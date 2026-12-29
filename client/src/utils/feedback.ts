export function toastError(err: unknown) {
  const message = err instanceof Error ? err.message : '操作失败，请稍后重试';
  uni.showToast({ title: message, icon: 'none' });
}

export function toastSuccess(title: string) {
  uni.showToast({ title, icon: 'success' });
}
