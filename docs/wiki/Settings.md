# Settings

## 打开方式
- 快捷键：`Alt + S`
- 面板顶部 `Save` 会显示 `Saving / Saved / Save Failed` 状态反馈。

## 主要分区
- `Dashboard`
  - 面板透明度、弹窗透明度、遮罩透明度、Toast 透明度
- `Settings`
  - 页面增强：PTP/HDB 豆瓣、PTP 组名显示、豆瓣/IMDb 快搜
  - 发布行为：默认匿名、发布后自动下载
  - 外部数据源：IMDb->豆瓣方式、PTGen 来源
  - 域名别名：CHD 域名、TorrentLeech 域名
  - 快搜模板编辑器（支持 legacy 模板行：`<a ...>` / `名称|URL` / 纯 URL）
  - 图床 API Key：PTPImg / Freeimage / ImgBB
- `Sites`
  - 启用站点
  - 常用站点（收藏）
  - 列表页快搜开关（PTP/HDB/HDT）
- `Remote`
  - 远程侧边栏开关
  - 默认跳检、推送前确认
  - qB / TR / Deluge 客户端配置与测试

## 从老版 Auto-Feed 导入
Tampermonkey 不允许一个脚本读取另一个脚本的存储，所以要借助老版自己的设置页：

1. 在 Tampermonkey 里同时启用老版和新版。
2. 在任意种子页点老版转种栏里的「脚本设置」。
3. 在打开的页面顶部点绿色的「导入到新版 Auto-Feed」，核对弹窗里的改动后确认。离开页面前可以在原处撤销。
4. 确认没问题后关闭老版。

- 会导入：启用站点、常用站点、快速搜索、PTP / HDB 豆瓣信息与 PTP 组名、豆瓣 / IMDb 快速搜索、默认匿名、IMDb→豆瓣方式、PTGen 来源、CHD / TL 域名，以及 TMDB、PTPImg、Freeimage、ImgBB 的 Key。
- 老版里从没改过的站点列表和快速搜索不会导入，继续用新版默认值。
- TorrentLeech 只支持 `torrentleech.org` 和 `torrentleech.cc`，PTGen 来源不支持「豆影」；没导入的选项会在导入后列出。
- 新版没有对应开关：HDB 折扣颜色、BTN 暗色、其他站点中文信息、NexusHD IPv6 网址。
- 不会导入：远程下载器（到「远程推送」里用「导入 JSON」选择原来的配置文件）、签到站点、豆影 Key、TL rsskey、Gifyu Key，以及新版不支持的站点。

## 说明
- 所有配置持久化在油猴存储（`auto_feed_settings`）。
- 站点启用状态受 `src/config/*` 与 `SiteCatalogService` 控制。
- 快搜默认预设来自上游 legacy 脚本（含 `nzbs.in`、字幕站等独立搜索站点）。
