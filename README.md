# OpenDMR CPS

[English](README.en.md) · 浏览器里的写频软件，用于运行 [OpenDMR](https://github.com/va3bpf/OpenDMR) 固件的
**Baofeng DM-32 / DM-32UV**。

当前版本 **13.11**（[版本记录](CHANGELOG.md)）

## 功能

- 信道（FM / DMR / P25 / NXDN / M17 / YSF / AM / USB / LSB；P25 的 NAC，NXDN 的 RAN，M17 的 CAN，YSF 的 DG-ID）、区域、联系人、TG 列表、APRS 配置、VFO A / B、呼号和 DMR ID
- 电台菜单里的设置（通用、电台、显示、声音、APRS），功率 50 mW – 10 W，每个信道和 VFO 各自的功率
- APRS：符号从 94 个字符的下拉列表里选
- 业余卫星：勾选即加入电台，轨道自动下载（AMSAT / CelesTrak）
- SSTV：打开图片、选模式（14 种）写入电台发送；读出电台收到的图并存为 PNG（OpenDMR 带 SSTV 的固件）
- DMR ID 数据库：导入 CSV（如 radioid.net 的 user.csv，点一下就能下载），按国家筛选，写入电台后收到呼叫时显示呼号、名字、城市、州/省和国家（OpenDMR 0.4.0 及以后；全部 ID 都存得下，只写变了的部分）
- 中文名称按 GB2312 写入，电台上正常显示
- 用写频线直接读写电台；只写有改动的部分，电台自己的其他设置不会被覆盖
- 码表文件保存 / 打开
- CSV 导入 / 导出，格式和 OpenGD77 CPS 一样（信道、区域、联系人、TG 列表、APRS），可以直接导入 OpenGD77 的 CSV，也可以把别的软件的信道表改成这个格式导入（[说明](docs/csv.md)）
- 电台主题：新建自己的配色、给自带主题改色或隐藏，在电台自己的屏幕上预览（OpenDMR 0.6.0 及以后）
- 界面语言：把 OpenDMR 压缩包里 languages 文件夹的语言（中文、西班牙文……）和需要的字库写进电台（OpenDMR 0.8.0 及以后）
- 短信：编辑快捷短语，查看、删除、导出收件箱和发件箱（OpenDMR 0.9.0 及以后）
- 中文 / English / Español / Русский 界面（每种语言一个文件，在 `js/lang/`），深色模式

## 刷写与备份

侧栏最后的 **刷写与备份**（Flasher）页使用页面顶部连接的串口和速率设置，以及你选择的、解压后的 OpenDMR 发布目录：固件
（`opendmr.bin`，以及写在数据 Flash 0x200000 的固件数据 `opendmr_data.bin`）和写进电台 RAM 的两个程序（`tools/debug/updater/updater.bin`、`tools/backup/dumper/dumper.bin`）都来自
这个目录，保证是同一个版本。每次做一个任务，按步骤来：

- **更新 OpenDMR**：通过写频线只写不同的扇区，不用 PTT + SK1 升级模式，和 OpenDMR 的 `tools/debug/fw_update.py` 一样。
- **安装到原厂电台**：走芯片引导程序（电台关机再开机）。
- **备份与恢复**：程序 Flash（1 MB）和数据 Flash（16 MB，含这台电台的出厂校准），各自可以备份（读完再和电台逐扇区核对）
  或写回，走芯片引导程序。写回原厂程序 Flash 备份就是退回原厂固件；数据 Flash 备份只有在出厂校准扇区和电台一致时才写。
  码表本身用「读取电台」和「保存文件」备份。

程序 Flash 只写固件区（0xC000 以上），下面的引导程序不动。电台屏幕和页面上的记录会显示每一步，记录可以存成文件。

## 使用

1. 用 **Chrome 或 Edge** 打开（需要 Web Serial），两种方式任选：
   - 从 [Releases](../../releases) 下载 **`opendmr-cps.html`**（或用本仓库里的），双击打开，不用装任何东西。卫星轨道从
     CelesTrak / TLE API 下载
   - 双击 `start.bat`（或运行 `py serve.py`），打开 `http://localhost:8000`。这样还能从 AMSAT 下载卫星轨道
2. 电台开机、插上写频线，点「连接电台」，选择写频线的串口
3. 「从电台读取」→ 编辑 →「写入电台」，电台写完自动重启

写入前建议先「保存文件」备份。

## 许可

见 [LICENSE](LICENSE)：可以自由使用和修改，**仅限非商业用途**。

## 开发

`index.html`、`css/`、`js/` 是源码，通过 serve.py 打开即可调试（浏览器不从磁盘上的文件加载 JS 模块）。

- `py release.py`：生成发行用的 `opendmr-cps.html`（代码合成一个文件，压缩到最小）。改完源码后运行。
  需要先安装：`py -m pip install rjsmin rcssmin minify-html zopfli`
- `py build.py`：生成可读的 `opendmr-cps-debug.html`，用于调试从磁盘直接打开的情况
- 测试（不用电台，Node 18+）：`node tools/web/tests/test-updater.mjs`、`test-bootloader.mjs`、`test-screen.mjs`、`test-i18n.mjs`、`test-ysf.mjs`、`test-custom-data.mjs`
