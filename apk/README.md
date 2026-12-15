# 黑猫 Wiki 离线 App · 构建与发布

本项目负责 Wiki 站点的 Android 离线壳，工程位于 `03_Wiki/app`。

```text
输入：03_Wiki/site
输出：离线 APK + Wiki 站点更新包 + 更新清单
```

不包含：

```text
02_Apps/BlackCatRank
BlackCatRankCalculator
任何排行计算器数据
```

## 当前版本

```text
站点版本         1.9.0
App 版本         1.9.0
App versionCode  19000
最低 App 版本    1.9.0
发布方式         GitHub Actions（推送 v* tag 触发）
Release          https://github.com/R1haraYu/fantasy-cat-wiki/releases/latest
```

站点、App、`latest.json`、`minAppVersion` 四者保持一致，均为 **1.9.0**。

## 1.9.0 发布物

本地已构建：

```text
app/release/app-release.apk        487,803,989 bytes
app/release/wiki-site-1.9.0.zip    430,170,078 bytes
app/release/site_manifest.json     2,255 files
app/release/latest.json
```

哈希：

```text
APK SHA-256       833368287d0ad16b10e3dad524707e2e11755b2258ac9be95852072d634c6f94
站点 zip SHA-256  38b9d324a668ff9eae19be6d677f3af70e1e47cca960a7b68334918ee916281e
manifest SHA-256  dc69f5b1ee7f016ef73027ae88b839f484f6eaf538ca295b8ee04fef3e8d1675
latest.json       app/release/latest.json
```

GitHub Release `v1.9.0`（CI 构建，已发布）：

```text
app-release.apk           487,800,865 bytes
  SHA-256                 4247549fd1e1cf827d528a47aa9e5b98ba2f983101b9d8420ac4fe7e209eac72
wiki-site-1.9.0.zip       430,166,936 bytes
  SHA-256                 0bc00a40c13811e1c5ac37bc0e02d05321626d2604fd6d7d71b66044b9945128
site_manifest.json        388,653 bytes
  SHA-256                 b01e5102c9f32e42521783beeb4a572b4a09d8dcfb589aea0662038acac9932c
```

> 本地构建与 CI 构建哈希不同（本地工作树 CRLF，CI checkout LF）；各自与同批 `latest.json` 一致。分发以 GitHub Release 的 `latest.json` 为准。

APK 证书：

```text
CN=BlackCat Wiki, OU=Wiki, O=BlackCat, L=Shanghai, ST=Shanghai, C=CN
SHA-256  26e4f884438523e0fe71a8f3071794fc7f5f777112dca10293e741c8a5e7d0e6
```

## 离线资源

APK 内置全部站点内容与媒体，不依赖外网读取：

```text
站点页面 / 图鉴 / 数据 / 搜索索引
23 段终结技视频（media/ultimate）
513 个语音 WAV（assets/voice）
抽卡模拟器与 23 段抽卡视频（复用 media/ultimate）
抽卡语音（复用 assets/voice）
游戏立绘 / Spine / 场景背景 / 商城图标
```

站点 `page-ultimates.js` 与抽卡均使用本地 `media/ultimate`；`gacha/media`、`gacha/audio` 与 `site/download` 的重复/旧资源已删除。除站内「下载 App」导航链接外，站点不再引用任何外部资源。

## 1.9.0 主要修复

- 内容：隐藏 6 个 CKEY 道具（269→263）、补 `audience8`、修 7 个终结技图标与 10035 默认头像、修复 0 字节立绘、删除死文件
- 站点：修 header 注入与导航重叠、重做 CLS/无障碍/搜索/角色详情/怪物分页、品牌图瘦身、favicon
- 抽卡：dialog/focus/ARIA、保底与 UP 文案、浅色 Logo、页脚对比度、导入预览/备份/恢复、保存失败提示、删除调试接口
- App：manifest 路径/版本白名单、反回退、下载/解压上限、可取消、WebView 边界、overlay 校验、APK 更新提示
- 发布：固定 release keystore、`assembleRelease`、发布 `app-release.apk`、`apkBytes`、版本统一

修复记录位于 `04_ReverseEngineering/audit/audit_20261215/fixes_*.md`。

## 目录

```text
03_Wiki/app/
  keystore/                       固定项目 release keystore（见下方说明）
  app/                            Android 工程
  tools/build_site_manifest.py    生成逐文件 SHA-256 清单
  tools/make_release.py           生成站点 zip / latest.json
  tools/verify_release.py         校验发布物
  tools/check_scope.py            检查发布范围
  app/src/main/assets/site_manifest.json
  release/                        1.9.0 本地发布物
```

## 本地构建

要求：

```text
JDK 17
Android SDK 34
Gradle 8.7
```

在 `03_Wiki` 目录执行：

```bash
python app/tools/build_site_manifest.py \
  --site site \
  --version 1.9.0 \
  --exclude apk --exclude .github --exclude .git \
  --exclude-glob 'img/**/*.png' --exclude-glob 'img/**/*.jpg' --exclude-glob 'img/**/*.jpeg' \
  --out app/app/src/main/assets/site_manifest.json

gradle -p app assembleRelease
```

GitHub Actions 构建：

```bash
gradle -p apk -PwikiSiteDir=../.. assembleRelease
```

## 发布

推送 `v*` tag 后，`.github/workflows/wiki-apk.yml` 会：

```text
1. 生成站点 manifest（排除 apk/.github/.git 与 img png/jpg）
2. 构建 release APK（固定 keystore）
3. 生成 wiki-site-1.9.0.zip / latest.json（含 apkBytes）
4. 校验发布包与范围
5. 创建 GitHub Release 并上传 4 个文件
```

```bash
git tag v1.9.0
git push origin v1.9.0
```

Release 附件：

```text
app-release.apk
wiki-site-1.9.0.zip
site_manifest.json
latest.json
```

## 更新流程

```text
1. App 启动 / 点击「检查更新」/ 长按页面
2. 读取 Release 的 latest.json
3. 校验 latest 字段、minAppVersion、版本不高于/不低于当前内容
4. 比较 manifestSha256
5. 一致 -> 离线使用
6. 不一致 -> 增量文件下载（单文件/总量/文件数上限），失败回退完整 zip
7. 解压到 files/wiki/staging，逐文件 SHA-256 校验
8. 原子写入 current.json，清理旧版本
9. 内容版本低于当前版本 -> 拒绝（anti-rollback）
```

## 存储

```text
APK assets                    只读基线站点
files/wiki/versions/<version> 已下载的活动站点
files/wiki/current.json       当前活动版本
files/wiki/staging/           临时校验目录
files/wiki/update.zip         完整更新包（成功后删除）
```

只保留一个活动下载版本；APK 里的基线 assets 无法运行时删除。

## 安全说明

### 固定 release keystore 与迁移

`apk/keystore/` 内的 `blackcat-release.jks` 是**项目公开的固定发布密钥**（密码在 `keystore.properties`，随仓库公开）。它用于保证发布 APK 的签名连续、关闭 debuggable，并让后续版本可覆盖安装；它**不是秘密**，不能证明发布者身份。正式对外分发建议改为 GitHub Encrypted Secrets 保存私钥（README 的构建流程已兼容固定 keystore）。

> 0.8.x/1.8.x 旧版 APK 为 debug 签名或旧密钥签名，**无法直接覆盖安装** 1.9.0 release APK。请先卸载旧版，再安装 `app-release.apk`；抽卡本地存档在 WebView localStorage 中，卸载会丢失，请先在旧版存档页导出 JSON。

### 更新签名

当前更新链仍为：

```text
GitHub Release latest.json + site_manifest.json + 文件 SHA-256
```

**客户端尚未实现独立数字签名验证**；信任根仍是 GitHub 仓库/Release 写权限 + TLS。反回退、路径白名单、资源上限、overlay 哈希校验已实现。离线签名更新需要独立密钥与 GitHub Secret，留作下一发布门槛。

### 其他

- 当前 App 只保留 `INTERNET` 权限；无文件访问、无明文、无混合内容、无 WebView 调试、`allowBackup=false`
- 抽卡本地存档使用 AES-GCM + 固定内置密钥，属编码混淆，不是机密性保护
- 更新覆盖层删除内置基线文件后仍可能回退到 APK 旧文件（F-06 架构限制）

## 已知限制

- 更新元数据无独立签名（F-01）
- 未实现 Wi-Fi-only 下载（已移除 `ACCESS_NETWORK_STATE`）
- 旧 debug 版需卸载重装
- 终结技/Spine/语音体积仍导致 APK ~488MB；图片/音频转码列在后续优化
- 6 位角色缺少官方获得语音：科薇丝、爱洛、瑞恩斯、凯伊、奈亚、欧米伽
