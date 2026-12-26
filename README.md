# GPT Workup

两套可以离线演奏、编辑和导出音乐的浏览器工作室。下载并解压仓库后，使用 Chrome 或 Edge 打开对应的独立 HTML，等待音色加载完成后按空格播放。

| 曲目 | 独立演奏器 | 说明 | 演奏示范 |
| --- | --- | --- | --- |
| 马赛曲 · La Marseillaise | [乐团工作室.html](orchestra/乐团工作室.html) | [操作说明](orchestra/使用说明.md) · [谱源](orchestra/谱源.md) | [管弦乐全奏](orchestra/管弦乐全奏.wav) |
| 守望莱茵 · Die Wacht am Rhein | [守望莱茵.html](rhein/守望莱茵.html) | [历史编制与演奏说明](rhein/历史编制与演奏说明.md) | [军乐全奏](rhein/守望莱茵-军乐全奏.wav) |

两首曲目分别采用管弦乐与军乐队编制，各有 16 个独立声部。按 S 可独听多个声部，M 控制静音。工程菜单用于保存与导入 JSON。导出支持 WAV 和 MIDI。

每个目录中的 `index.html` 是分文件源码入口，修改脚本后请打开该入口进行测试。中文名的 HTML 是已内嵌脚本和音色的独立版本。两个项目的乐器编号不同，请在对应的演奏器中打开各自的工程。

乐谱来源、独立配器说明、VSCO 2 Community Edition 单音清单及 CC0 许可随各项目提供。
