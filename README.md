# 湖北公考宝典 iOS

仓库包含可离线运行的 `湖北公考宝典` iOS 工程。

## 自动构建 IPA

1. 在 GitHub 仓库的 **Actions** 页面选择 **构建湖北公考宝典 iOS 安装包 (.ipa)**。
2. 点击 **Run workflow**。
3. 未配置证书时，工作流会生成未签名的 `HongbeiGongkao-unsigned.ipa`。
4. 在仓库的 **Settings → Secrets and variables → Actions** 中配置以下 Secrets，可生成已签名 IPA：
   - `P12_BASE64`
   - `P12_PASSWORD`
   - `MOBILEPROVISION_BASE64`

构建产物可在对应工作流运行记录的 **Artifacts** 区下载。
