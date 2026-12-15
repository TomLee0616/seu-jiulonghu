# 湖光之上 · Above Jiulonghu

**如果在东南大学九龙湖校区修一条过山车，你会从哪里下车？**

从南门上车，越过李文正图书馆前的大草坪，在九曲桥上方侧倾，绕行湖岸、运动场与学院组团。2 分 35 秒时，列车停在土木教学科研楼北门。最后 13 秒留给步行入楼和院名墙前的一次对焦。

[![在李文正图书馆前的大草坪上方俯冲](media/cover.jpg)](https://tomlee0616.github.io/seu-jiulonghu/)

**[观看影片](https://tomlee0616.github.io/seu-jiulonghu/)　·　[进入三维校园](https://tomlee0616.github.io/seu-jiulonghu/explore/)　·　[跟随路线导览](https://tomlee0616.github.io/seu-jiulonghu/guide/)**

[**下载 1080p 成片**](https://github.com/TomLee0616/seu-jiulonghu/releases/download/v1.0.0/SEU_Jiulonghu_1080p.mp4) · [下载 720p 影片](https://raw.githubusercontent.com/TomLee0616/seu-jiulonghu/main/media/jiulonghu.mp4) · [全程路线图](media/route.png) · [4K 封面](media/cover-4k.jpg) · [中英字幕](media/jiulonghu.srt) · [影片原声](media/above-jiulonghu.mp3)

## 三种游览方式

| 入口 | 可以做什么 |
| --- | --- |
| 影片首页 | 观看 2 分 48 秒的第一视角影片，按 10 个章节跳转，沿途有 45 处中英文地名。 |
| 三维校园 | 在自由观察、第一视角和车外跟拍间切换，按中英文名或网格编号检索 203 组建筑与构筑物。其中 193 组有沿轨观察位。 |
| 互动导览 | 在地图上跟随影片，选择地点回看沿途场景。45 个地点和 3 个到站镜头均有对应选帧。 |

| 湖光号 | 九龙湖 | 土木工程学院 |
|:---:|:---:|:---:|
| ![湖光号](media/carriage.jpg) | ![九龙湖](media/lake.jpg) | ![土木工程学院](media/arrival.jpg) |

## 离线与本地运行

可从 [v1.0.0 发布页](https://github.com/TomLee0616/seu-jiulonghu/releases/tag/v1.0.0) 下载独立网页。打开 `SEU_Explore.html` 即可离线浏览三维校园。在 `SEU_Guide.html` 中选择本地 MP4，路线图会跟随影片进度。

下载并解压仓库，或执行以下命令。网页为静态文件，无需账号、构建步骤或 API 密钥。

```sh
git clone https://github.com/TomLee0616/seu-jiulonghu.git
cd seu-jiulonghu
python3 -m http.server 8080 --bind 127.0.0.1
```

访问 [本机首页](http://127.0.0.1:8080/)、[三维校园](http://127.0.0.1:8080/explore/) 或 [互动导览](http://127.0.0.1:8080/guide/)。直接双击 HTML 时，浏览器可能会拦截模型数据。建议使用支持 WebGL 2 的新版浏览器。若本地播放器无法立即跳到片尾，等影片加载完成，或换用支持 HTTP Range 的静态服务器。

## 网站发布

GitHub Pages 从 `gh-pages` 分支的根目录发布，文件使用相对路径。更新时在 `main` 上测试页面，然后将同一提交同步到 `gh-pages`。

## 制作与数据

场景以 Blender 4.3.2 建模，按每秒 24 帧记录 4,032 帧相机运动。影片用 Embree 进行光线追踪并单独合成。WebGL 2 版本沿用相同轨道和场景坐标，简化植被、远景及部分光照以便实时浏览。原始 Blender 工程未包含在此仓库中。

- [三维渲染与交互](explore/) · [导览与地图](guide/) · [影片及配套素材](media/)
- [建筑中英文索引](data/Names.csv) · [地名与时码](data/Places.geojson) · [简化建筑轮廓](data/CampusModel.geojson)
- [8,802.62 米虚拟轨道](data/Track.geojson) · [相机逐帧参数](data/Camera.csv) · [空间数据说明](data/说明.txt)

## 资料与署名

作品参考[校方规划总平面图](https://jbjsc.seu.edu.cn/2025/0630/c44712a534647/page.htm)、公开照片和 OpenStreetMap。不同资料的记录时间各异。部分楼高、立面、入口和植栽为估算，未接入校方 BIM 或实时传感数据。轨道与速度为虚拟设计，仅供艺术展示，不适用于实地导航、施工或设备设计。

地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。[本地投影数据](data/projected.json)及源自 OpenStreetMap 的衍生地理数据库按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。

天空环境使用 Greg Zaal 和 Jarod Guest 创作的 [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky)。原声使用 VCSL 和 VSCO 2 CE 的 CC0 音色。详见[资料与署名](credits/sources.txt)和[字幕字体许可](credits/license/)。

本项目为独立创作的非官方作品。校名、院名与标志的相应权益归各权利人。
