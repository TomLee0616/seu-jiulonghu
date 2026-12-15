# 湖光之上 · 制作数据与本地开发

[返回项目介绍](README.md) · [观看影片](https://tomlee0616.github.io/seu-jiulonghu/) · [三维校园](https://tomlee0616.github.io/seu-jiulonghu/explore/) · [互动导览](https://tomlee0616.github.io/seu-jiulonghu/guide/)

在线游览无需安装软件。以下说明供修改网页、查看数据或在本机调试的读者使用。

## 项目结构

| 目录或文件 | 内容 |
| --- | --- |
| [index.html](index.html) · [tour.js](tour.js) · [style.css](style.css) | 影片首页、章节时间和页面样式 |
| [explore](explore/) | WebGL 2 渲染、场景数据、光照和交互控制 |
| [guide](guide/) | 路线地图、影片同步和 48 张选帧 |
| [media](media/) | 720p 影片、字幕、原声、封面和路线图 |
| [data](data/) | 建筑、地名、轨道与相机数据 |
| [credits](credits/) | 参考资料、地图与字体许可 |

## 场景与镜头

- **建筑**　[中英文索引](data/Names.csv)包含 203 组建筑与构筑物。可用网格编号关联[建筑轮廓](data/CampusModel.geojson)、[分栋视角](data/BuildingViews.csv)和 [193 组沿轨观察位](data/RailViews.csv)。
- **路线**　[虚拟轨道](data/Track.geojson)长约 8,802.62 米。[三维采样点](data/Track.csv)记录轨道中线坐标及方向。
- **镜头**　[地名与时码](data/Places.geojson)覆盖 45 个地点和 3 个到站镜头。[相机逐帧参数](data/Camera.csv)记录全部 4,032 帧的机位、朝向与对焦距离。
- **坐标**　GeoJSON 使用 WGS 84 经纬度，场景采用局部投影坐标，单位为米。详见[空间数据说明](data/说明.txt)。

本仓库包含网页端模型和场景数据。原始 Blender 工程未随仓库发布。

## 在本机预览修改

在装有 Git 和 Python 3 的电脑上打开终端。若已下载并解压仓库，进入含有 `index.html` 的目录，只需执行最后一行。

```sh
git clone https://github.com/TomLee0616/seu-jiulonghu.git
cd seu-jiulonghu
python3 -m http.server 8080 --bind 127.0.0.1
```

保持终端运行，在**同一台电脑**的浏览器地址栏输入 `127.0.0.1:8080`，从首页进入三维校园或互动导览。按 `Ctrl+C` 停止服务。停止服务后，该本机地址随即失效。

- 仓库里的网页需要通过 HTTP 加载模型文件。若要直接双击打开，请改用[发布页](https://github.com/TomLee0616/seu-jiulonghu/releases/tag/v1.0.0)中的独立离线网页。
- 本地视频若暂时无法跳到片尾，可等待文件加载完成，或使用支持 HTTP Range 的静态服务器。
- 三维校园需要 WebGL 2。请使用支持硬件加速的新版浏览器。

## 发布

[GitHub Pages 站点](https://tomlee0616.github.io/seu-jiulonghu/)从 `gh-pages` 分支的根目录发布。修改后先在 `main` 上测试，再将同一提交同步到 `gh-pages`。保留 `.nojekyll` 和相对资源路径，并检查项目子目录下的影片、校园和导览三个入口。

## 来源与使用范围

作品参考[校方规划总平面图](https://jbjsc.seu.edu.cn/2025/0630/c44712a534647/page.htm)、公开照片和 OpenStreetMap。不同资料的记录时间各异。部分楼高、立面、入口和植栽为估算，未接入校方 BIM 或实时传感数据。虚拟轨道和速度仅供艺术展示，请勿用于导航或工程设计。

地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。[本地投影数据](data/projected.json)及源自 OpenStreetMap 的衍生地理数据库按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。

天空环境使用 Greg Zaal 和 Jarod Guest 创作的 [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky)。原声使用 VCSL 和 VSCO 2 CE 的 CC0 音色。详见[资料与署名](credits/sources.txt)和[字幕字体许可](credits/license/)。
