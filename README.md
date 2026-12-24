# 湖北公考宝典 iOS

仓库包含可离线运行的 `湖北公考宝典` iOS 工程。

## Windows 构建并安装 IPA（无需 Mac）

1. 在 GitHub 仓库的 **Actions** 页面打开 **构建湖北公考宝典 iOS 安装包 (.ipa)**，点击 **Run workflow**。
2. 等待 macOS 云端构建完成，在工作流运行记录的 **Artifacts** 区下载 `HongbeiGongkao-unsigned.ipa`。
3. 使用 Windows 版 Sideloadly 和自己的 Apple ID 对 IPA 签名，并安装到 iPhone。
4. 首次安装后，在 iPhone 打开 **设置 → 通用 → VPN 与设备管理**，信任对应的开发者证书。

免费 Apple ID 签名通常有效 7 天；到期后通过 Sideloadly 重新签名安装。

### 直接生成已签名 IPA（可选）

在仓库的 **Settings → Secrets and variables → Actions** 中配置以下 Secrets，工作流即可使用 Apple 证书签名：
   - `P12_BASE64`
   - `P12_PASSWORD`
   - `MOBILEPROVISION_BASE64`

此方式需要有效的 `.p12` 证书及对应的 `.mobileprovision` 描述文件。
