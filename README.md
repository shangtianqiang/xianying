# 显影：AI 绘图提示词画廊

**在线预览：<https://shangtianqiang.github.io/xianying/>**

把 831 条 AI 绘图提示词和它们生成的图片放在一起，边看图边读提示词。本项目只做图片和提示词的可视化展示。

## 能做什么

- 按关键词、模型、画幅和标签筛选图片
- 点开图片查看完整提示词，一键复制
- 144 条提示词带有可替换的词，改完再复制
- 圈选喜欢的图片，收藏保存在自己的浏览器里

## 数据来源

提示词和图片爬取自 **[造物](https://zaowu.maolai.cc)**（zaowu.maolai.cc），收录时间为 2026 年 4 月 28 日至 5 月 12 日。

造物标注的原始出处主要包括：

- [OpenNana](https://opennana.com)：421 条
- [X](https://x.com) 上的公开帖子：367 条
- [freestylefly/awesome-gpt-image-2](https://github.com/freestylefly/awesome-gpt-image-2)：25 条

有出处的条目，可以在画廊详情里点“来源”查看原文。

提示词和图片的版权归原作者所有，本项目仅供学习和交流。图片直接从造物加载，仓库里不保存图片文件。如果你是作者并希望移除内容，请提交 [Issue](https://github.com/shangtianqiang/xianying/issues)。

## 本地使用

下载仓库后，双击 `gallery/index.html` 即可打开，不需要安装依赖，但需要联网加载图片。

修改 `data/prompts.json` 后，运行下面的命令更新画廊：

```bash
python3 gallery/build-data.py
```
