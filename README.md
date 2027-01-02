> **建议先安装 [GBY-Plugin Shelf 插件快捷栏](https://github.com/22646998/GBY-Plugin-Shelf/releases/latest)**，方便在 Sketch 画布右侧快速打开和切换已安装的插件。本插件也可单独使用。

# GBY-Jelly · 果冻动态图标

在 Sketch 里浏览 **293 枚** [Made of Jelly](https://madeofjelly.com/) 图标。鼠标移到图标上，预览它自己的动效。拖到画布上，得到可以继续编辑的静态矢量图层。

**[下载 GBY-Jelly v0.1.0（ZIP）](https://github.com/22646998/GBY-Jelly/releases/download/v0.1.0/GBY-Jelly-0.1.0.zip)**　·　[版本记录](https://github.com/22646998/GBY-Jelly/releases)

<img src="preview.png" width="248" alt="GBY-Jelly 侧栏，显示可搜索的彩色图标、收藏、大小和配色控件">

## 安装和更新

1. 解压下载的 ZIP，双击 `GBY-Jelly.sketchplugin`。
2. 打开一份 Sketch 设计稿，选择「插件 → GBY-Jelly → 果冻动态图标」。配合 [GBY-Plugin Shelf](https://github.com/22646998/GBY-Plugin-Shelf) 0.2.13 或更新版本，可从插件栏开关面板。

插件提供 [Sketch 更新源](appcast.json)。启用插件更新后，Sketch 会定期检查 GitHub 发行版。图标库随插件一起更新，本地浏览、预览和插入均可离线完成。

选择「插件 → GBY-Jelly → 关闭面板」可关闭这个插件的面板。双箭头可收起面板，其他插件和设计稿保持打开。

## 使用

- 按中文、拼音、英文名称或分类查找。搜索框回车只确认输入。方向键进入列表后可按回车插入。
- 移入播放、移开复位，也可点底部重播按钮。支持 0.5× 至 2× 速度。可在「…」中关闭悬停播放，遵循 macOS 的「减少动态效果」设置。
- 单击选中，双击或拖入画布插入。可修改尺寸、切换原色与自定义配色、复制 SVG，也可在选中图层的范围内等比替换。
- 画布图层保留可编辑的矢量路径。动画只在面板中预览，复制的是静态 SVG。
- 收藏、最近使用和偏好仅保存在本机。插件不会上传设计稿。

## 来源与版权

图标、动画及相关实现来自 Minwook Shin 的 [Made of Jelly](https://github.com/minwookshin/madeofjelly)，采用官方 [madeofjelly 0.6.0](https://www.npmjs.com/package/madeofjelly/v/0.6.0) 中的 SVG、动画函数和调色实现。Copyright (c) 2026 Minwook Shin。

[MIT 许可](Jelly-LICENSE.txt) 允许个人和商业使用、修改与再分发。复制或分发图标或实质部分时，即使是单枚图标，也请一并提供原版权声明及完整许可。可将其放入项目的第三方声明，无需在界面上显示署名。插件复制的 SVG 已附许可注释。导入 Sketch 或优化 SVG 后注释可能丢失，交付时请同时保留许可文件。

安装包在 `Contents/Resources` 中保留 [MIT 原文](Jelly-LICENSE.txt)、[上游第三方声明](THIRD-PARTY.txt) 和 [Octicons 许可](octicons-LICENSE)。也可点面板下方「关于与版权」离线查看。商标权归各自权利人所有。

GBY 负责插件界面、中文分类与 Sketch 集成。此项目独立开发，未获 Made of Jelly 或 Sketch 官方背书。

## 从源码构建

仓库已包含离线资源，无需安装 npm 依赖。

```sh
python3 build.py
node check.cjs
```

安装包与更新源输出在 `dist/`。如需重建图标资源，可从 npm 下载 `madeofjelly-0.6.0.tgz` 并运行 `python3 vendor.py /path/to/madeofjelly-0.6.0.tgz`。脚本先校验固定版本和摘要，再提取本插件使用的部分。
