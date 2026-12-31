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
站点版本         1.12.2
App 版本         1.12.2
App versionCode  19122
最低 App 版本    1.12.2
发布方式         GitHub Actions（推送 v* tag 触发）
Release          https://github.com/R1haraYu/fantasy-cat-wiki/releases/latest
```

站点、App、`latest.json`、`minAppVersion` 四者保持一致，均为 **1.12.2**。

## 1.12.2 更新（2026-12-31）

- 角色详情舞台改用游戏 `P_UI_Avatar_*` 原生坐标系，移除运行时自动拟合；30 个角色逐个锁定桌面/手机参数，立绘与伴生背景/特效/书框层同步。
- 首页生日轮播放大到 130%，顶部对齐，只保留半身构图。
- 系统页移除家园标签、角色图鉴移除可见数量、活动页移除独立说明与统计行；攻略升级为列表 + 独立文章页，移除指定安利段。

## 1.12.1 发布物（本地构建）

本地已构建：

```text
app/release/app-release.apk        509,076,803 bytes
app/release/wiki-site-1.12.1.zip   451,289,105 bytes
app/release/site_manifest.json     2,303 files
app/release/latest.json
```

哈希：

```text
APK SHA-256       cdbd134885ed9ab35ba5716a30ffb5a9e20a25d2c13a085c474f03d94c57b397
站点 zip SHA-256  feef71a0192684798c5d77358f1581ec22afdb8968dd99e21566e8220550c2cd
manifest SHA-256  f3bf8100db1a93a83e1f8d7e885fefe90ea05f5ac7fd24bbf655c8610c367745
latest.json       app/release/latest.json
```

GitHub Release `v1.12.1`（CI 构建，已发布，tag `2b68c7c`）：

```text
app-release.apk           509,073,607 bytes  SHA-256 d41deaef499e94972e17c89d2ca70d1ca9ba654ab73c88f5c0419cc79f3624d6
wiki-site-1.12.1.zip      451,285,889 bytes  SHA-256 27f9c3c9dac460b6b600b4eb04031b084365fb0018d96a91d9b94756f3577637
site_manifest.json        398,573 bytes      SHA-256 2f086a3a3eb29fd143c3c06cf5e22093a3970e0c30220745980166c7fe0f9615
```

> CI 与本地产物哈希因行尾（本地 CRLF / CI LF）不同；各自与同批 `latest.json` 一致，分发以 GitHub Release 的 `latest.json` 为准。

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

## 1.12.1 属性公式与详情精简（2026-12-25）

- 角色属性：移除 HP/ATK 的 `RarityLevel_f` 稀有度加成；实机 1★辛德瑞拉 / 3★凯茜 / 2★奈亚逐项一致
- 角色详情：删除移动端顶部概览摘要卡（名称/标签/四项数据/Lv·★/查看完整资料）及对应 JS/CSS
- 站点与 App 1.12.1

## 1.12.0 同步 2026-12-25 热更（2026-12-25）

- 莉娜「雪映晶心」上线：角色皮肤 3、重绘半身、Spine 立绘+背景+Q版；付费商店 880 紫晶
- 终极大食花实装：3-9-3「怎么老是你？」Lv90 Boss；PIC_42 头像；67 关敌人等级调整；怪物 101、关卡 116、搜索 996
- 全角色星阶系数 1.25/1.4/1.6/1.85/2.15/2.5；角色详情 0★ 面板 +25%；排行仍 11-30 快照
- 10023_30 星夜华服增加背景层；贸易战新增欧米伽梦境水晶；阿尔法限定池数据（模拟器仅常规祈愿）
- 道具 277（隐藏 13 / 可见 264）、付费商店 45、贸易战 46、角色 30、活动 2

## 1.11.1 隐藏未实装内容 + Spine（2026-12-23）

- 温妮弗德「星夜华服」接入 Spine：立绘 `SK_Avatar_Winifred_Skin_01`、Q版 `SK_MiniAvatar_Winifred_Skin_01`（含 fx）；修复提取 atlas 的 `\r\r\n` 行尾
- 未实装暂时隐藏：莉娜「雪映晶心」付费条目（付费商店 44）、终极大食花（怪物 100 / 搜索 994）；数据与素材保留
- 角色页 10023 皮肤 3：立绘/Q版均以 Spine 渲染，静态 bust 作回退
- 道具 277（隐藏 13 / 可见 264）、角色 30、活动 2
- 10019_30 头像/半身/图标、98 首领图标/立绘保留未引用，待实装恢复

## 1.11.0 同步 2026-12-23 热更（2026-12-23）

- 温妮弗德「星夜华服」上线：角色详情皮肤 3、官方头像/半身、官方皮肤钥匙与圣诞雪晶图标
- 莉娜「雪映晶心」预售预告：付费商店 880 紫晶，2026-12-24 预售、2027-01-23 上线；角色页暂不展示（无皮肤表行）
- 新首领「终极大食花」（Id 98，HP 20,000）；怪物 101、搜索 995
- 付费商店 45 项（新增星夜华服 78 时装券、雪映晶心 880 紫晶）
- 圣诞礼物屋累计奖励末档 90→80；奖励序列仍 90 次
- 道具 277（隐藏 13 / 可见 264）；角色 30；活动 2

## 1.10.1 精简页面文字（2026-12-21）

- 移除各页大段副标题、引导说明与冗余页脚；统一页脚为单行免责声明
- 保留 H1/计数/筛选、活动奖励、角色数据与必要状态提示
- 角色详情合并中英双语小标题；地图/任务/排行/搜索/终结技等页去掉重复说明

## 1.10.1 主要更新（2026-12-21 热更）

- 新增活动 **圣诞礼物屋（EV_CHRISTMAS_2026）**：青叶镇喷泉右侧，每日 05:00 刷新 3 个礼盒、每个 100 圣诞雪晶、首次免费、未开礼盒不保留；累计 90 次奖励 10/25/45/60/75/90 档。
- 新道具 **圣诞雪晶（Item_4202）**：活动代币，可查道具页与活动页；新隐藏钥匙 **星夜华服（K_SkinKey_10023_30）**。
- 收藏战令 7 个花束名称/战斗效果描述、装备箱说明、贸易战争商店首行价格（150→100）、委托板「梦游猪→漫游猪」同步。
- 新增活动页 `events.html`、活动数据 `data/events.js`、搜索「活动」分类、首页与移动端更多入口。
- 皮肤 10023_30（星夜华服）的数据与美术资源未在本次热更快照中下发；活动页已注明，角色页暂不展示。
- 官方未下发 T_Icon_Item_4202 / T_Icon_Item_SkinKey_10023_30；圣诞雪晶图标取自活动说明图，星夜华服暂用礼盒图，详情见 `04_ReverseEngineering/audit/hot_update_20261221_assets.md`。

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
  release/                        1.10.1 本地发布物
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
  --version 1.10.1 \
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
3. 生成 wiki-site-1.10.1.zip / latest.json（含 apkBytes）
4. 校验发布包与范围
5. 创建 GitHub Release 并上传 4 个文件
```

```bash
git tag v1.10.1
git push origin v1.10.1
```

Release 附件：

```text
app-release.apk
wiki-site-1.10.1.zip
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

> 0.8.x/1.8.x 旧版 APK 为 debug 签名或旧密钥签名，**无法直接覆盖安装** 1.10.1 release APK。请先卸载旧版，再安装 `app-release.apk`；抽卡本地存档在 WebView localStorage 中，卸载会丢失，请先在旧版存档页导出 JSON。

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
