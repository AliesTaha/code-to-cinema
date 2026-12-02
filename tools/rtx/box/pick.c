/* pick.c: a Vulkan layer that shows the application ONE physical device: number HALDEN_VK_PICK (0, 1, 2 ...) of the driver's own list.
 *
 * Why (29 Nov 2026, lab/v11/rtx/README.md): Chrome (ANGLE) draws on the first discrete card it is shown. An RTX box has eight identical cards, and the
 * device-select layer of Debian 12's Mesa (22.3.6), which pins the B200 farm's browsers by PCI address, does not do that here: asked for any one card it gave
 * the last one of the list (seven of eight browsers on one card, measured). This layer is the same idea with nothing but the filter in it; it is compiled
 * when the box starts (server.py boot) and switched on only for the film's browsers:
 *     VK_LAYER_PATH=<folder of halden_pick.json>  VK_INSTANCE_LAYERS=VK_LAYER_HALDEN_pick  HALDEN_VK_PICK=<n>
 * The four entry points are those of Mesa's src/vulkan/device-select-layer. It intercepts nothing at device level, so it is not in the path of any drawing. */
#include <pthread.h>
#include <stdlib.h>
#include <string.h>
#include <vulkan/vulkan.h>
#include <vulkan/vk_layer.h>

#define MAXI 32
static struct { VkInstance inst; PFN_vkGetInstanceProcAddr gipa; PFN_vkDestroyInstance destroy; PFN_vkEnumeratePhysicalDevices enumerate; } T[MAXI];
static pthread_mutex_t M = PTHREAD_MUTEX_INITIALIZER;

static int find(VkInstance i) { for (int k = 0; k < MAXI; k++) if (T[k].inst == i) return k; return -1; }

static VKAPI_ATTR VkResult VKAPI_CALL pick_CreateInstance(const VkInstanceCreateInfo *ci, const VkAllocationCallbacks *al, VkInstance *out) {
  VkLayerInstanceCreateInfo *c = (VkLayerInstanceCreateInfo *)ci->pNext;
  while (c && !(c->sType == VK_STRUCTURE_TYPE_LOADER_INSTANCE_CREATE_INFO && c->function == VK_LAYER_LINK_INFO)) c = (VkLayerInstanceCreateInfo *)c->pNext;
  if (!c || !c->u.pLayerInfo) return VK_ERROR_INITIALIZATION_FAILED;
  PFN_vkGetInstanceProcAddr gipa = c->u.pLayerInfo->pfnNextGetInstanceProcAddr;
  PFN_vkCreateInstance create = (PFN_vkCreateInstance)gipa(VK_NULL_HANDLE, "vkCreateInstance");
  if (!create) return VK_ERROR_INITIALIZATION_FAILED;
  c->u.pLayerInfo = c->u.pLayerInfo->pNext;
  VkResult r = create(ci, al, out);
  if (r != VK_SUCCESS) return r;
  pthread_mutex_lock(&M);
  int k = find(VK_NULL_HANDLE); if (k < 0) k = 0;
  T[k].inst = *out; T[k].gipa = gipa;
  T[k].destroy = (PFN_vkDestroyInstance)gipa(*out, "vkDestroyInstance");
  T[k].enumerate = (PFN_vkEnumeratePhysicalDevices)gipa(*out, "vkEnumeratePhysicalDevices");
  pthread_mutex_unlock(&M);
  return r;
}

static VKAPI_ATTR void VKAPI_CALL pick_DestroyInstance(VkInstance i, const VkAllocationCallbacks *al) {
  if (i == VK_NULL_HANDLE) return;
  pthread_mutex_lock(&M);
  int k = find(i); PFN_vkDestroyInstance d = k >= 0 ? T[k].destroy : NULL; if (k >= 0) T[k].inst = VK_NULL_HANDLE;
  pthread_mutex_unlock(&M);
  if (d) d(i, al);
}

static VkResult chosen(VkInstance i, VkPhysicalDevice *dev) {
  pthread_mutex_lock(&M);
  int k = i == VK_NULL_HANDLE ? -1 : find(i); PFN_vkEnumeratePhysicalDevices en = k >= 0 ? T[k].enumerate : NULL;
  pthread_mutex_unlock(&M);
  if (!en) return VK_ERROR_INITIALIZATION_FAILED;
  uint32_t n = 0; VkResult r = en(i, &n, NULL);
  if (r != VK_SUCCESS && r != VK_INCOMPLETE) return r;
  if (n == 0) return VK_ERROR_DEVICE_LOST;
  VkPhysicalDevice *all = (VkPhysicalDevice *)calloc(n, sizeof(VkPhysicalDevice));
  if (!all) return VK_ERROR_OUT_OF_HOST_MEMORY;
  r = en(i, &n, all);
  if ((r != VK_SUCCESS && r != VK_INCOMPLETE) || n == 0) { free(all); return r == VK_SUCCESS ? VK_ERROR_DEVICE_LOST : r; }
  const char *e = getenv("HALDEN_VK_PICK"); uint32_t want = e ? (uint32_t)strtoul(e, NULL, 10) : 0;
  *dev = all[want % n]; free(all);
  return VK_SUCCESS;
}

static VKAPI_ATTR VkResult VKAPI_CALL pick_EnumeratePhysicalDevices(VkInstance i, uint32_t *count, VkPhysicalDevice *devs) {
  VkPhysicalDevice d; VkResult r = chosen(i, &d);
  if (r == VK_ERROR_DEVICE_LOST) { *count = 0; return VK_SUCCESS; }
  if (r != VK_SUCCESS) return r;
  if (!devs) { *count = 1; return VK_SUCCESS; }
  if (*count < 1) return VK_INCOMPLETE;
  devs[0] = d; *count = 1; return VK_SUCCESS;
}

static VKAPI_ATTR VkResult VKAPI_CALL pick_EnumeratePhysicalDeviceGroups(VkInstance i, uint32_t *count, VkPhysicalDeviceGroupProperties *g) {
  VkPhysicalDevice d; VkResult r = chosen(i, &d);
  if (r == VK_ERROR_DEVICE_LOST) { *count = 0; return VK_SUCCESS; }
  if (r != VK_SUCCESS) return r;
  if (!g) { *count = 1; return VK_SUCCESS; }
  if (*count < 1) return VK_INCOMPLETE;
  g[0].physicalDeviceCount = 1; g[0].physicalDevices[0] = d; g[0].subsetAllocation = VK_FALSE; *count = 1; return VK_SUCCESS;
}

static VKAPI_ATTR PFN_vkVoidFunction VKAPI_CALL pick_GetInstanceProcAddr(VkInstance i, const char *name) {
  if (!strcmp(name, "vkGetInstanceProcAddr")) return (PFN_vkVoidFunction)pick_GetInstanceProcAddr;
  if (!strcmp(name, "vkCreateInstance")) return (PFN_vkVoidFunction)pick_CreateInstance;
  if (!strcmp(name, "vkDestroyInstance")) return (PFN_vkVoidFunction)pick_DestroyInstance;
  if (!strcmp(name, "vkEnumeratePhysicalDevices")) return (PFN_vkVoidFunction)pick_EnumeratePhysicalDevices;
  if (!strcmp(name, "vkEnumeratePhysicalDeviceGroups")) return (PFN_vkVoidFunction)pick_EnumeratePhysicalDeviceGroups;
  if (i == VK_NULL_HANDLE) return NULL;
  pthread_mutex_lock(&M);
  int k = find(i); PFN_vkGetInstanceProcAddr next = k >= 0 ? T[k].gipa : NULL;
  pthread_mutex_unlock(&M);
  return next ? next(i, name) : NULL;
}

__attribute__((visibility("default"))) VKAPI_ATTR VkResult VKAPI_CALL vkNegotiateLoaderLayerInterfaceVersion(VkNegotiateLayerInterface *v) {
  if (!v || v->loaderLayerInterfaceVersion < 2) return VK_ERROR_INITIALIZATION_FAILED;
  v->loaderLayerInterfaceVersion = 2;
  v->pfnGetInstanceProcAddr = pick_GetInstanceProcAddr; v->pfnGetDeviceProcAddr = NULL; v->pfnGetPhysicalDeviceProcAddr = NULL;
  return VK_SUCCESS;
}
