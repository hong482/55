<script lang="ts">
export default {
  onLaunch() {
    // 小程序启动时执行，登录态按需在角色入口处恢复
  },
};
</script>

<style>
page {
  background: #f5f6f8;
  color: #1f2329;
  font-size: 28rpx;
  font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

view,
text,
input,
textarea {
  box-sizing: border-box;
}

.page {
  min-height: 100vh;
  padding: 32rpx;
}

.hero-card {
  padding: 40rpx 36rpx;
  border-radius: 24rpx;
  background: linear-gradient(135deg, #ff8a3d 0%, #ff6a00 100%);
  color: #ffffff;
  box-shadow: 0 16rpx 40rpx rgba(255, 106, 0, 0.22);
}

.hero-title {
  display: block;
  font-size: 44rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
}

.hero-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  line-height: 40rpx;
  opacity: 0.9;
}

.card {
  margin-top: 28rpx;
  padding: 32rpx;
  background: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 6rpx 24rpx rgba(31, 35, 41, 0.04);
}

.section-title {
  display: block;
  font-size: 30rpx;
  font-weight: 600;
}

.muted {
  display: block;
  margin-top: 12rpx;
  color: #8a9099;
  font-size: 26rpx;
  line-height: 40rpx;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 0;
}

.row + .row {
  border-top: 1rpx solid #f0f1f3;
}

.row-title {
  display: block;
  font-size: 30rpx;
  font-weight: 500;
}

.row-sub {
  display: block;
  margin-top: 8rpx;
  color: #8a9099;
  font-size: 24rpx;
}

.row-arrow {
  color: #c0c4cc;
  font-size: 36rpx;
}

.btn-primary {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 92rpx;
  border-radius: 46rpx;
  background: #ff6a00;
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 500;
}

.btn-primary.disabled {
  background: #ffc7a3;
}

.btn-ghost {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 88rpx;
  margin-top: 28rpx;
  border-radius: 44rpx;
  border: 1rpx solid #e4e6eb;
  background: #ffffff;
  color: #4e5661;
  font-size: 28rpx;
}

.field {
  margin-top: 28rpx;
}

.field-label {
  display: block;
  margin-bottom: 12rpx;
  color: #4e5661;
  font-size: 26rpx;
}

.field-input {
  width: 100%;
  height: 88rpx;
  padding: 0 24rpx;
  border-radius: 16rpx;
  background: #f5f6f8;
  font-size: 28rpx;
}

.field-textarea {
  width: 100%;
  height: 140rpx;
  padding: 20rpx 24rpx;
  border-radius: 16rpx;
  background: #f5f6f8;
  font-size: 28rpx;
}

.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 88rpx;
}

.divider {
  height: 1rpx;
  background: #f0f1f3;
}

.badge {
  display: inline-flex;
  align-items: center;
  height: 38rpx;
  padding: 0 14rpx;
  border-radius: 8rpx;
  background: #fff1e6;
  color: #ff6a00;
  font-size: 22rpx;
}

.badge-gray {
  background: #f0f1f3;
  color: #6b7280;
}

.empty {
  padding: 120rpx 0;
  text-align: center;
  color: #8a9099;
  font-size: 26rpx;
}
</style>
