# Changelog / 版本记录

## 0.15.4 (2026-12-30)

Goes with OpenDMR 0.13.4. 配合 OpenDMR 0.13.4。

- **Write radio asks about the radio settings of an opened file** when they differ from the radio's: keep the radio's, or
  write the file's. They were left out without a word before, so a default power saved in a file never reached the
  radio ([#122](https://github.com/va3bpf/opendmr-cps/pull/122), OpenDMR [#804](https://github.com/va3bpf/OpenDMR/issues/804)).
  **写入电台时会询问文件里的电台设置**：打开的文件和电台里的设置不一样时，列出不同的项，可以保留电台的，也可以写入文件的。
  以前不写也不提示，文件里存的默认功率到不了电台。
- **The default power shown on a channel** is the one the radio really has after the write
  ([#121](https://github.com/va3bpf/opendmr-cps/pull/121), OpenDMR [#804](https://github.com/va3bpf/OpenDMR/issues/804)).
  **信道上显示的默认功率** 是写入后电台实际使用的功率。
- **The General page scrolls**: its lower part could not be reached on a small window
  ([#121](https://github.com/va3bpf/opendmr-cps/pull/121), OpenDMR [#808](https://github.com/va3bpf/OpenDMR/issues/808)).
  **「常规」页可以滚动**：窗口较小时，以前看不到下面的内容。
- **TG lists never written on the radio** no longer give "contact 65535 does not exist" warnings
  ([#123](https://github.com/va3bpf/opendmr-cps/pull/123), OpenDMR [#815](https://github.com/va3bpf/OpenDMR/issues/815)).
  **电台里从没写过的 TG 列表** 不再报「联系人 65535 不存在」。
- Settings: **Timeout beep** is marked as being for firmware up to 0.13.3; OpenDMR 0.13.4 no longer has it
  (OpenDMR [#822](https://github.com/va3bpf/OpenDMR/pull/822)).
  设置：**超时提示** 标明只用于 0.13.3 及以前的固件，OpenDMR 0.13.4 已去掉这个提示音。

## 0.15.3 (2026-12-28)

Goes with OpenDMR 0.13.3. 配合 OpenDMR 0.13.3。

- **1050 and 1750 Hz as the receive tone** of an FM channel: the radio stays quiet until that tone comes, for example
  the alert tone of a NOAA weather channel. Use it with OpenDMR 0.13.3 or newer. An older CPS shows these tones as a
  DCS code ([#118](https://github.com/va3bpf/opendmr-cps/pull/118), OpenDMR [#800](https://github.com/va3bpf/OpenDMR/issues/800)).
  **FM 信道的接收音可以选 1050 和 1750 Hz**：平时静音，收到这个信号音才打开，比如 NOAA 天气频道的警报音。要配合
  OpenDMR 0.13.3 或更新的版本；旧版写频软件会把它们显示成 DCS 码。

## 0.15.2 (2026-12-27)

Goes with OpenDMR 0.13.2. 配合 OpenDMR 0.13.2。

- **SSTV**: OpenDMR 0.13.2 keeps many received pictures; **Read received images** lists them all, newest first, to read
  one or all and save as PNG. Writing the picture to send asks first when it would take the place of received ones
  ([#115](https://github.com/va3bpf/opendmr-cps/pull/115), OpenDMR [#778](https://github.com/va3bpf/OpenDMR/issues/778)).
  **SSTV**：OpenDMR 0.13.2 能保存多张收到的图；**读取收到的图** 把它们全部列出来，最新的在前，可以读一张或全部，存成 PNG。
  写入要发送的图时，如果会占掉收到的图，会先问一下。
- Settings: **DTMF receive** (Display options), off by default ([#114](https://github.com/va3bpf/opendmr-cps/pull/114), OpenDMR [#763](https://github.com/va3bpf/OpenDMR/issues/763)).
  设置：**接收DTMF**（显示选项），默认关闭。

## 0.15.1 (2026-12-25)

Goes with OpenDMR 0.13.1. 配合 OpenDMR 0.13.1。

- **Flasher**: writes the firmware's data file `opendmr_data.bin` together with the firmware. OpenDMR 0.13.1 needs it
  for digital voice: do not install 0.13.1 with an older CPS ([#106](https://github.com/va3bpf/opendmr-cps/pull/106), OpenDMR [#711](https://github.com/va3bpf/OpenDMR/pull/711)).
  **刷机**：把固件的数据文件 `opendmr_data.bin` 和固件一起写入。OpenDMR 0.13.1 的数字语音要用它：不要用旧版 CPS 刷 0.13.1。
- **Tones** (General page): your own boot, talk permit and low battery tones, with Play ([#107](https://github.com/va3bpf/opendmr-cps/pull/107), OpenDMR [#364](https://github.com/va3bpf/OpenDMR/issues/364)).
  **提示音**（常规页）：自定义开机音、允许发射音和低电量音，可以试听。
- **D-STAR repeaters and contacts** (General page): 32 repeaters, chosen per channel, and 64 contacts to pick as YOUR
  on the radio ([#109](https://github.com/va3bpf/opendmr-cps/pull/109), OpenDMR [#592](https://github.com/va3bpf/OpenDMR/issues/592), OpenDMR [#524](https://github.com/va3bpf/OpenDMR/issues/524)).
  **D-STAR 中继和联系人**（常规页）：32 个中继，每个信道可以各选一个；64 个联系人，在电台上选作 YOUR。
- **TG lists of up to 64** talk groups, 32 before ([#110](https://github.com/va3bpf/opendmr-cps/pull/110), OpenDMR [#525](https://github.com/va3bpf/OpenDMR/issues/525)).
  **通话组列表最多 64 个组**，原来是 32 个。
- Settings: **Bass** and **Treble** ([#108](https://github.com/va3bpf/opendmr-cps/pull/108), OpenDMR [#580](https://github.com/va3bpf/OpenDMR/issues/580)); the auto power off is now **Auto sleep** ([#111](https://github.com/va3bpf/opendmr-cps/pull/111)).
  设置：**低音** 和 **高音**；自动关机改为 **自动睡眠**。

## 0.15.0 (2026-12-23)

Goes with OpenDMR 0.13.0. 配合 OpenDMR 0.13.0。

- **TETRA channels**: mode TETRA (receive only) on the Channels page and in CSV import / export (Channel Type
  `TETRA`); a TETRA channel needs no transmit frequency ([#103](https://github.com/va3bpf/opendmr-cps/pull/103),
  OpenDMR [#669](https://github.com/va3bpf/OpenDMR/issues/669)).
  **TETRA 信道**：信道页和 CSV 导入 / 导出（信道类型 `TETRA`）支持 TETRA 模式（只收）；TETRA 信道不需要发射频率。
- The new Chinese font file (`cjk.bin` from [opendmr-languages](https://github.com/va3bpf/opendmr-languages), with
  20 px characters) is written on the Languages page as before; update the firmware to 0.13.0 first.
  新的中文字库（[opendmr-languages](https://github.com/va3bpf/opendmr-languages) 里的 `cjk.bin`，加了 20 号字）照常在
  「语言」页写入；请先把固件升级到 0.13.0。

## 0.14.6 (2026-12-22)

Goes with OpenDMR 0.12.10. 配合 OpenDMR 0.12.10。

- **SSTV** page: open a picture, choose the mode (14 of them) and fill or whole, and write it to the radio as the
  picture to send; read the picture the radio received (or the one to send) and save it as PNG
  ([#100](https://github.com/va3bpf/opendmr-cps/pull/100), OpenDMR [#662](https://github.com/va3bpf/OpenDMR/issues/662)).
  The DMR ID database now ends at 0x300000, where the pictures start.
  **SSTV** 页：打开图片，选模式（14 种）和填满或完整，写入电台作为要发送的图；读出电台收到的图（或要发送的图），存为 PNG。
  DMR ID 数据库现在到 0x300000 为止，图片从那里开始存。
- Messages: APRS text messages (sent and received over FM) are shown with the others
  ([#99](https://github.com/va3bpf/opendmr-cps/pull/99), OpenDMR [#663](https://github.com/va3bpf/OpenDMR/issues/663)).
  短信：经 FM 收发的 APRS 短信和其他短信一起显示。
- Satellites: a **Digital mode** (DMR, P25, D-STAR or C4FM) for a satellite's voice frequencies, for its digital
  voice days ([#98](https://github.com/va3bpf/opendmr-cps/pull/98), OpenDMR [#388](https://github.com/va3bpf/OpenDMR/issues/388)).
  卫星：给卫星的话音频率设 **数字模式**（DMR、P25、D-STAR 或 C4FM），用于它的数字话音日。
- VFO step **8.33 kHz** ([#97](https://github.com/va3bpf/opendmr-cps/pull/97), OpenDMR [#636](https://github.com/va3bpf/OpenDMR/issues/636)).
  VFO 步进 **8.33 kHz**。
- Receive-only bands as the firmware has them ([#96](https://github.com/va3bpf/opendmr-cps/pull/96), OpenDMR [#629](https://github.com/va3bpf/OpenDMR/issues/629)).
  只收频段和固件一致。

## 0.14.5 (2026-12-20)

Goes with OpenDMR 0.12.9. 配合 OpenDMR 0.12.9。

- Zones: up to 80 channels a zone also in a codeplug read in the stock format, which kept 16
  ([#87](https://github.com/va3bpf/opendmr-cps/pull/87), [#86](https://github.com/va3bpf/opendmr-cps/issues/86)).
  The zones are now always stored with 80 channels a zone.
  区域：原厂格式读进来的 codeplug 也能放 80 个信道（以前只能 16 个），区域一律按每区 80 个信道存。
- Channels: NXDN **Rate**, NXDN48 or NXDN96; NXDN96 transmits with firmware 0.12.9
  ([#90](https://github.com/va3bpf/opendmr-cps/pull/90), [#91](https://github.com/va3bpf/opendmr-cps/pull/91), OpenDMR [#372](https://github.com/va3bpf/OpenDMR/issues/372)).
  信道：NXDN **速率**，NXDN48 或 NXDN96；固件 0.12.9 起 NXDN96 也能发射。
- Channels: YSF **Voice**, DN (default) or VW (full rate)
  ([#92](https://github.com/va3bpf/opendmr-cps/pull/92), OpenDMR [#310](https://github.com/va3bpf/OpenDMR/issues/310)).
  信道：YSF **语音**，DN（默认）或 VW（全速率）。
- DMR IDs: optional **NXDN IDs** (RadioID's nxdn.csv) written with the DMR IDs, for NXDN callers' names with firmware
  0.12.9 ([#93](https://github.com/va3bpf/opendmr-cps/pull/93), OpenDMR [#401](https://github.com/va3bpf/OpenDMR/issues/401)).
  DMR ID：可选的 **NXDN ID**（RadioID 的 nxdn.csv）和 DMR ID 一起写入，固件 0.12.9 起 NXDN 主叫显示名字。
- Settings: **DMR mic** is now **Digital mic**, the mic gain of every digital mode
  ([#89](https://github.com/va3bpf/opendmr-cps/pull/89), OpenDMR [#607](https://github.com/va3bpf/OpenDMR/issues/607)).
  设置：**DMR 话筒** 改名 **数字话筒**，是所有数字模式的话筒增益。

## 0.14.4 (2026-12-09)

Goes with OpenDMR 0.12.3. 配合 OpenDMR 0.12.3。

- Unsaved changes: a dot on **Save file** and **Write radio** until the codeplug is saved or written, and "● " in the
  tab title ([#79](https://github.com/va3bpf/opendmr-cps/pull/79), [#71](https://github.com/va3bpf/opendmr-cps/issues/71), thanks Jamyn).
  未保存的修改：**保存文件** 和 **写入电台** 上显示一个圆点，保存或写入后消失，标签页标题前加 "● "（感谢 Jamyn）。
- Settings → Display: **Standby LED**, the green LED flashes briefly every 4 s while the radio is idle
  ([#80](https://github.com/va3bpf/opendmr-cps/pull/80), OpenDMR [#415](https://github.com/va3bpf/OpenDMR/issues/415)).
  设置 → 显示：**待机指示灯**，空闲时绿灯每 4 秒短闪一下。
- Settings: **Rx AGC** as named levels: Off, Very soft, Soft, Medium, Loud, Max
  ([#83](https://github.com/va3bpf/opendmr-cps/pull/83), OpenDMR [#448](https://github.com/va3bpf/OpenDMR/pull/448)).
  设置：**接收 AGC** 改为档位：关、很轻、轻、中、响、最大。

## 0.14.3 (2026-12-07)

Goes with OpenDMR 0.12.2. 配合 OpenDMR 0.12.2。

- Satellites: the ISS preset's APRS on **437.825 MHz** simplex, ARISS's frequency since late February 2026
  ([#76](https://github.com/va3bpf/opendmr-cps/pull/76), OpenDMR [#394](https://github.com/va3bpf/OpenDMR/issues/394)).
  An ISS already in a codeplug keeps 145.825: change its APRS frequencies on the Satellites page.
  卫星：ISS 预设的 APRS 改为 **437.825 MHz** 同频收发（ARISS 从 2026 年 2 月下旬起用这个频率）。已经写进 codeplug 的 ISS 仍是
  145.825，请在卫星页面里改它的 APRS 频率。
- VFO page: a VFO whose power follows the default power is shown so, and no longer saved as its own power just by
  opening the page ([#74](https://github.com/va3bpf/opendmr-cps/pull/74), thanks Jamyn).
  VFO 页面：跟随默认功率的 VFO 正确显示，只打开页面不会再把它存成自己的功率（感谢 Jamyn）。
- Text messages: one deleted while Write radio is running is no longer lost from the delete list; it goes with the
  next write ([#75](https://github.com/va3bpf/opendmr-cps/pull/75), thanks Jamyn).
  短信：写入电台过程中删除的短信不会再漏掉，下次写入时删除（感谢 Jamyn）。

## 0.14.2 (2026-12-06)

Goes with OpenDMR 0.12.1. 配合 OpenDMR 0.12.1。

- DCS: the 104 standard codes, not 83 ([#69](https://github.com/va3bpf/opendmr-cps/pull/69), with OpenDMR
  [#378](https://github.com/va3bpf/OpenDMR/pull/378)): 036, 053, 122 ... are in the tone lists and CSV import. With
  firmware before 0.12.1 these 21 codes go out as an empty DCS word.
  DCS：104 个标准码，不再是 83 个：036、053、122 等出现在亚音列表和 CSV 导入里。0.12.1 以前的固件发这 21 个码时是空的 DCS 字。
- Radio settings → Display → **P25 ID lookup** ([#68](https://github.com/va3bpf/opendmr-cps/pull/68), OpenDMR
  [#357](https://github.com/va3bpf/OpenDMR/pull/357)). Fix: "LEDs" and "DMR CRC" were shown inverted and written back
  inverted.
  电台设置 → 显示 → **P25 查呼号**。修复："指示灯" 和 "DMR校验" 显示反了，写回去也是反的。
- CSV DCS test updated for the 104 codes ([#70](https://github.com/va3bpf/opendmr-cps/pull/70), thanks Jamyn).
  CSV DCS 测试改为 104 个码（感谢 Jamyn）。

## 0.14.1 (2026-12-05)

Goes with OpenDMR 0.12.0: use this one to update a radio to OpenDMR 0.12.0. 配合 OpenDMR 0.12.0：把电台升级到 OpenDMR
0.12.0 请用这一版。

- Flasher ([#65](https://github.com/va3bpf/opendmr-cps/pull/65)): after an update, the watchdog is turned off on the
  firmware's new cable command line (OpenDMR 0.12.0), and as before for an older firmware. With CPS 0.14.0 an update to
  OpenDMR 0.12.0 is written but ends with "the radio did not come back" (power it off and on).
  刷机：升级完成后，用固件新的数据线命令行关看门狗（OpenDMR 0.12.0），旧固件仍按原来的方式。用 CPS 0.14.0 升级到 OpenDMR
  0.12.0 时固件能写进去，但最后会报"电台没回来"（关机再开即可）。
- Reads and writes checked with the radio's sector CRCs ([#55](https://github.com/va3bpf/opendmr-cps/pull/55), in
  [#64](https://github.com/va3bpf/opendmr-cps/pull/64)): a byte garbled on the cable is read again or written again.
  读写用电台的扇区 CRC 校验：线上错了的字节会重读或重写。
- One codeplug read or write at a time ([#53](https://github.com/va3bpf/opendmr-cps/pull/53)); VFOs follow deleted or
  replaced contacts and TG lists ([#52](https://github.com/va3bpf/opendmr-cps/pull/52)); CSV import reports names
  several records share ([#54](https://github.com/va3bpf/opendmr-cps/pull/54)) and clears DCS codes the radio can't send
  ([#61](https://github.com/va3bpf/opendmr-cps/pull/61)). Thanks Jamyn.
  同一时间只进行一个读写；删除或替换联系人、TG 列表时 VFO 的引用也跟着改；CSV 导入时提示重名记录，并清掉电台发不出的 DCS 码。感谢 Jamyn。

## 0.14.0 (2026-12-04)

Goes with OpenDMR 0.11.0. 配合 OpenDMR 0.11.0。

- D-STAR ([#56](https://github.com/va3bpf/opendmr-cps/pull/56)): channels in mode D-STAR; a channel's route (direct, or
  via the repeater of the D-STAR settings), also in the channel list and the CSV ("D-STAR Repeater"); General → D-STAR:
  the repeater's callsign and module, MY2, YOUR and the message the radio sends.
  D-STAR：信道可选 D-STAR 模式；每个信道选直连或经 D-STAR 设置里的中继（信道列表和 CSV 的「D-STAR Repeater」列也有）；
  常规 → D-STAR：中继呼号和模块、MY2、YOUR，以及电台发送的短消息。
- Contributing rules ([#57](https://github.com/va3bpf/opendmr-cps/pull/57)): CONTRIBUTING.md; untested pull requests,
  drafts older than 7 days and pull requests to main are closed.
  贡献规则：新增 CONTRIBUTING.md；没测过的 PR、超过 7 天的草稿和提到 main 的 PR 会被关闭。

## 0.13.3 (2026-12-03)

Fixes for 0.13.2; goes with OpenDMR 0.10.4. 0.13.2 的修复，配合 OpenDMR 0.10.4。

- Radio settings ([#47](https://github.com/va3bpf/opendmr-cps/pull/47), [#45](https://github.com/va3bpf/opendmr-cps/issues/45),
  thanks Jamyn): the page shows its settings again; in 0.13.2 it showed only the group buttons once radio settings
  were read or opened ("groupName is not defined").
  电台设置：页面重新显示设置项；0.13.2 读取电台或打开带电台设置的文件后，只剩分组按钮（「groupName is not defined」）。
- Write radio ([#46](https://github.com/va3bpf/opendmr-cps/pull/46), thanks Jamyn): changed custom data blocks (NXDN
  ID, language, themes, satellites, scan lockouts, boot image) go into the radio's own chain by type, so a block the
  radio added after the read (a side key assignment, the FM radio's list) is kept instead of overwritten. An edit
  saved to a file before Write radio, or left by a failed write, is still written.
  写入电台：改过的自定义数据块（NXDN ID、语言、主题、卫星、扫描屏蔽、开机画面）按类型放进电台自己的数据链，读取之后电台新加的块
  （侧键设置、收音机列表）保留，不再被覆盖。写入前先保存了文件，或上次写入失败，改动仍然会写入。
- The page declares the language it shows from the start ([#48](https://github.com/va3bpf/opendmr-cps/pull/48),
  thanks Jamyn): Chrome no longer offers to translate it from Chinese.
  页面一开始就声明显示的语言：Chrome 不再提示「从中文翻译」。

## 0.13.2 (2026-12-02)

Goes with OpenDMR 0.10.4. 配合 OpenDMR 0.10.4。

- P25 trunking on a channel (OpenDMR 0.10.4, [#42](https://github.com/va3bpf/opendmr-cps/pull/42)): the channel
  editor's P25 section has a **P25 trunking** checkbox: the channel is a trunked system's control channel, which the
  radio follows and never transmits on (byte 50, bit 0x01). The channel list tags such channels, Channels.csv has a
  `P25 Trunk` column at the end, and a P25 channel's contact is called its talkgroup / contact.
  P25 集群跟随按信道设置（OpenDMR 0.10.4）：信道编辑器的 P25 一栏有「P25集群跟随」复选框：这个信道是集群的控制信道，电台跟随它，
  不在它上面发射（第 50 字节 0x01）。信道列表给这样的信道加标签，Channels.csv 末尾多一列 `P25 Trunk`，P25 信道的联系人改称
  「通话组 / 联系人」。
- Review before writing ([#42](https://github.com/va3bpf/opendmr-cps/pull/42), the idea and code from
  [#40](https://github.com/va3bpf/opendmr-cps/pull/40), mvisions): what the codeplug refers to that is not there (a
  channel's contact, a zone's channel, a TG list's contact) and frequencies outside the radio's bands are listed
  before a write; **Write anyway** goes on. A channel that never transmits (Rx only, a P25 control channel) isn't
  checked for its Tx frequency.
  写入前检查：码表里引用了不存在的东西（信道的联系人、区域里的信道、TG 列表里的联系人）、频率不在电台频段内时，写入前列出来；
  「仍然写入」可以继续。不发射的信道（只收、P25 控制信道）不检查发射频率。
- Flasher update ([#38](https://github.com/va3bpf/opendmr-cps/pull/38), [OpenDMR #267](https://github.com/va3bpf/OpenDMR/issues/267)):
  a cable that passes the speed test but damages sectors or garbles replies at that speed makes the update go on one
  speed slower (750000, 375000, 250000, 115200) instead of stopping.
  刷机页的更新：写频线能通过速度测试、但在那个速度下写坏扇区或弄乱回复时，更新降一档速度继续（750000、375000、250000、115200），
  不再停下。
- APRS page ([#39](https://github.com/va3bpf/opendmr-cps/pull/39), [OpenDMR #269](https://github.com/va3bpf/OpenDMR/issues/269)):
  the beacon frequency's help says what the firmware does with it.
  APRS 页：信标频率的说明改成固件实际的做法。
- YSF channels (firmware 0.10.0 and later, opendmr_mode 0xA7): the mode in the channel and VFO editors and in CSV
  (Channel Type `YSF`), with its DG-ID (0 - 99, column `DG-ID`). YSF has no talk group: contact and TG list are not
  shown, and received calls are not filtered by the DG-ID. Stored as the firmware does: a digital channel with
  byte 37 = 0xA7, the DG-ID in byte 44 and the tag 0xB0 in byte 42. Without the CPS a YSF channel read and written
  back became a DMR channel.
  YSF 信道（固件 0.10.0 及以后，opendmr_mode 0xA7）：信道和 VFO 编辑、CSV（Channel Type `YSF`）都可以选，并可填
  DG-ID（0 - 99，`DG-ID` 列）。YSF 没有 talk group：不显示联系人和 TG 列表，接收也不按 DG-ID 过滤。存法和固件一致：
  数字信道，第 37 字节 0xA7，DG-ID 在第 44 字节，第 42 字节标记 0xB0。以前 YSF 信道经 CPS 读写一次会变成 DMR 信道。
- Interface languages: one file per language in `js/lang/` (`en.js` has every text; a text another language leaves
  out shows in English). serve.py, build.py and release.py find the files there: a new file is a new language,
  nothing else to change. The language button is now a menu of them; the browser's language picks the first one.
  界面语言：每种语言一个文件，放在 `js/lang/`（`en.js` 有全部文字；其他语言缺的文字显示英文）。serve.py、build.py、release.py
  自动找到这些文件：加一个文件就多一种语言，不用改别处。语言按钮改成列出这些语言的下拉菜单；首次打开按浏览器语言选择。
- Sources: `js/app.js` split up: one file per page in `js/ui/pages/`, the shared parts in `js/ui/` (`dom.js`: the
  DOM and form helpers; `state.js`: the codeplug, the link, the radio as `app.*`; `radio.js`: connect, read, write;
  `files.js`: codeplug and CSV files). `app.js` keeps the start and the page switch. The page works as before.
  源码：拆分 `js/app.js`：每个页面一个文件，放在 `js/ui/pages/`；共用部分放在 `js/ui/`（`dom.js`：DOM 和表单工具；`state.js`：
  码表、连接、电台等共享状态，写作 `app.*`；`radio.js`：连接和读写电台；`files.js`：码表文件和 CSV）。`app.js` 只留启动和页面切换。
  页面功能不变。
- Sources: the parts the pages repeated are shared: `download()` (the codeplug, CSV, messages, satellites, themes,
  receive and debug logs) lets the file's URL go a moment after the click, as some browsers need; `pickFiles()`
  for the file choosers; `localText()` for the texts kept with the radio's menus and the themes, so a new language
  shows English there. Themes page: the built-in themes show their Spanish names.
  源码：各页面重复的部分改成共用：`download()`（码表、CSV、短信、卫星、主题、接收日志和调试日志）在点击后稍等再释放文件的 URL，
  有的浏览器需要这样；`pickFiles()` 用于选文件；`localText()` 用于电台菜单和主题自带的多语言文字，新加的语言在那里显示英文。
  主题页：内置主题显示西班牙语名称。
- Русский interface ([#32](https://github.com/va3bpf/opendmr-cps/pull/32), mvisions): `js/lang/ru.js`; the texts it
  does not have yet (the debug log) show in English. `tools/web/tests/test-i18n.mjs` checks every language file
  against `en.js`: no unknown key, the same placeholders.
  俄语界面（[#32](https://github.com/va3bpf/opendmr-cps/pull/32)，mvisions）：`js/lang/ru.js`；还没翻译的文字（调试日志）显示英文。
  `tools/web/tests/test-i18n.mjs` 对照 `en.js` 检查每个语言文件：没有多余的 key，占位符一致。
- Toolbar: two rows whenever one does not fit, measured, not from 900 px down: the width depends on the language (at
  1080 - 1366 px Connect / Read / Write and the language menu were cut off even in English). Sidebar: a longer page
  name takes two lines, and the sidebar scrolls when the window is low.
  工具栏：一行放不下时就分两行（按实际宽度判断，不再固定在 900 px 以下）：需要的宽度随语言变化（1080 - 1366 px 时连英文界面的
  连接 / 读取 / 写入和语言菜单也会被挤出去）。侧边栏：较长的页面名称分两行显示；窗口较矮时侧边栏可滚动。

## 0.13.1 (2026-11-28)

- Debug page: "Save the log" reads the radio's debug log (needs OpenDMR 0.10.2: the lines the firmware writes where
  something fails), saves it as a text file to attach to an issue and shows the last lines
  ([OpenDMR #225](https://github.com/va3bpf/OpenDMR/pull/225)).
  调试页：「保存日志」读出电台的调试日志（需要 OpenDMR 0.10.2：固件在出错的地方写下的记录），存成文本文件附到 issue 里，并显示最后几行。
- Languages page: the font area goes on to 0x68C000 (OpenDMR 0.10.2), room for the new cjk.bin (3.75 MB, with the
  24 px names of dual watch). An older firmware refuses the writes past its end: update the firmware first.
  界面语言页：字库区延到 0x68C000（OpenDMR 0.10.2），放得下新的 cjk.bin（3.75 MB，带双守用的 24 号字）。旧固件写不进去，请先升级固件。
- Radio settings: Dual Watch on / off (Radio group), and the settings page scrolls inside its panel.
  电台设置：双守开关（电台组）；设置页在面板内滚动。
- Toolbar: below 900 px it no longer overflows: the buttons split into two rows at the group division, always visible.
  Row 1: brand + New / Open / Save / CSV. Row 2: cable speed + Connect / Read / Write and the language.
  工具栏：900 px 以下不再横向溢出：按钮按分组分成两行，始终可见。第一行：品牌 + 新建 / 打开 / 保存 / CSV；
  第二行：写频线速度 + 连接 / 读取 / 写入和语言。
- Radio settings: the DTMF timing ([OpenDMR #177](https://github.com/va3bpf/OpenDMR/issues/177)): digits a second,
  the delay before the first digit, the first digit and * / # longer, the hold after the last one. A codeplug from
  another tool can have a slow rate there (1 or 2 digits a second: a node number takes 4 - 9 s); 5 digits a second
  is our default. Values the radio can't use are shown as it takes them.
  电台设置：DTMF 时序（[OpenDMR #177](https://github.com/va3bpf/OpenDMR/issues/177)）：每秒几位、首位前延时、首位和 * / # 加长、
  末位后保持。其他写频软件写的码表里速率可能很慢（每秒 1 或 2 位，发一个节点号要 4 - 9 秒）；我们默认每秒 5 位。电台不能用的值，
  按电台实际采用的值显示。
- Radio settings: one group a page (General, Radio, Display, Sound, APRS, DTMF), chosen at the top.
  电台设置：每组一页（通用、电台、显示、声音、APRS、DTMF），在页面顶部切换。
- DCS: D346 in the tone lists, not D345 (not a DCS code: the radio sent no valid code with it); D345 in a codeplug
  or a CSV file is read as D346 ([OpenDMR #206](https://github.com/va3bpf/OpenDMR/issues/206)).
  DCS：亚音列表里是 D346，不是 D345（D345 不是 DCS 码，电台用它发不出有效的码）；码表或 CSV 里的 D345 读成 D346。

## 0.13.0 (2026-11-24)

- Messages page (needs OpenDMR 0.9.0): the radio's 16 quick texts edited (inserted with # while writing a message,
  63 bytes each), its inbox and outbox read (32 messages each; the outbox with delivered / sent / not sent), the ones
  ticked deleted, exported as CSV. A message is deleted only if it is still the same one on the radio, so one that
  arrived after the read is never removed ([OpenDMR #156](https://github.com/va3bpf/OpenDMR/pull/156)).
  短信页（需要 OpenDMR 0.9.0）：编辑电台的 16 条快捷短语（写短信时按 # 插入，每条 63 字节）；查看收件箱和发件箱（各 32 条，发件箱有
  已送达 / 已发送 / 未发出状态）；勾选删除、导出 CSV。只有电台上仍是同一条短信时才会删除，读取之后新收到的短信不会被误删
  （[OpenDMR #156](https://github.com/va3bpf/OpenDMR/pull/156)）。
- Flasher page (thanks Pablo LU8HPA, [#11](https://github.com/va3bpf/opendmr-cps/pull/11)): update OpenDMR, install
  it on a stock radio, back up and restore the program and data flash, all from the unzipped OpenDMR release folder,
  over the toolbar's port and cable speed.
  刷机页（感谢 Pablo LU8HPA，[#11](https://github.com/va3bpf/opendmr-cps/pull/11)）：用解压后的 OpenDMR 发布文件夹，通过工具栏的端口和
  写频线速度，更新 OpenDMR、安装到原厂电台、备份和恢复程序 Flash 与数据 Flash。
- Table cards with rounded corners; page heads one height, so the page no longer jumps when you switch
  ([#18](https://github.com/va3bpf/opendmr-cps/pull/18)).
  表格卡片改成圆角；各页标题栏高度一致，切换页面时不再跳动（[#18](https://github.com/va3bpf/opendmr-cps/pull/18)）。

## 0.12.0 (2026-11-22)

- Themes: Export theme saves the chosen theme (name, light or dark, colours) to a JSON file; Import themes adds such
  files as your own themes, to share them
  ([OpenDMR #117](https://github.com/va3bpf/OpenDMR/issues/117)).
  主题：“导出主题”把选中的主题（名字、亮色或暗色、颜色）存成 JSON 文件；“导入主题”把这种文件加成自己的主题，方便分享
  （[OpenDMR #117](https://github.com/va3bpf/OpenDMR/issues/117)）。
- "No room for the themes in the custom data" with plenty of room: the radio's custom data area held invalid data
  where a free place should be (zeros), and nothing could be added after it. Only when a change needs a new block
  there, the CPS now asks whether to clear the invalid part (the valid blocks before it are kept); once written, it
  doesn't ask again. A block of another length is no longer resized in place over the blocks after it
  ([OpenDMR #124](https://github.com/va3bpf/OpenDMR/issues/124); also "no room for the NXDN ID", #16).
  空间明明够却提示“no room for the themes in the custom data”：电台的自定义数据区里本该是空位的地方是无效数据（全 0），后面什么
  都加不进去。现在只有在这次修改确实要新增数据块时，CPS 才会询问是否清除这部分无效数据（前面有效的块都保留）；写入一次以后就不
  会再问。长度不同的同类数据块也不再原地改长度、覆盖后面的块（[OpenDMR #124](https://github.com/va3bpf/OpenDMR/issues/124)；
  “no room for the NXDN ID” 也是这个原因，#16）。
- Cable speed (toolbar, before Connect): “Auto speed” ticked as before (the fastest the cable keeps for the long writes, slower
  when sectors fail), or, unticked, the speed typed in the box (115200 ... 1312500, the radio’s nearest) used for every read and write, the codeplug too; an
  error says when the cable does not keep it. Kept in the browser. After a failed write the next try waits for the
  radio to drop the request cut short ([OpenDMR #125](https://github.com/va3bpf/OpenDMR/issues/125)).
  数据线速率（工具栏“连接电台”前面）：勾选“自动速率”（和以前一样，大量写入时用数据线能稳定工作的最快速率，扇区出错就降速），或者不勾选、在框里
  填一个速率（115200 ~ 1312500，取电台最接近的速率），所有读写（包括码表）都用它；数据线不支持时会报错。设置保存在浏览器里。写入失败后先等电台丢掉被截断
  的请求再重试（[OpenDMR #125](https://github.com/va3bpf/OpenDMR/issues/125)）。

## 0.11.1 (2026-11-21)

- Languages page: the languages and the Chinese font come from
  [opendmr-languages](https://github.com/va3bpf/opendmr-languages) now (OpenDMR 0.8.1 no longer has a languages
  folder in its zip): download it, choose its languages folder; the languages found are ticked.
  语言页：语言和中文字库改从 [opendmr-languages](https://github.com/va3bpf/opendmr-languages) 下载（OpenDMR 0.8.1 的压缩包
  里不再有 languages 文件夹）：下载后选它的 languages 文件夹，找到的语言默认勾选。

## 0.11.0 (2026-11-21)

- Boot screen image (General page): choose a picture, it becomes the radio's 240 x 320 power-on screen in 16
  colours (custom data block type 1), or take the preset; shown when Radio settings -> Boot screen is on. Needs
  OpenDMR 0.8.0 ([#14](https://github.com/va3bpf/opendmr-cps/pull/14), by vargasmiguel).
  开机画面图片（“常规”页）：选一张图片，转换成电台 240 x 320、16 色的开机画面（自定义数据块类型 1），也可以用预设图案；
  在“电台设置 → 开机画面”打开后显示。需要 OpenDMR 0.8.0。
- Languages page: the radio's interface languages are files now (OpenDMR 0.8.0: the firmware has English only).
  Choose the languages folder of the OpenDMR zip: Chinese and Spanish are ticked, Write puts them in the radio with
  the font Chinese needs (cjk.bin, about 2 minutes); what the radio has already is not written again. A language
  whose font is neither in the radio nor chosen is pointed out (the radio would show "??"). Languages and fonts in
  the radio are listed and can be deleted. Radio settings: the language list is English and the radio's languages
  (custom data "DT" 8, the language code).
  语言页：电台界面语言现在是文件（OpenDMR 0.8.0：固件只带英文）。选择 OpenDMR 压缩包里的 languages 文件夹，中文和西班牙文
  默认勾选，点“写入电台”就连同中文要用的字库（cjk.bin，约 2 分钟）一起写进电台；电台里已有的不重写。需要字库、而电台里没有也
  没选到字库的语言会提醒（否则电台显示“??”）。可以查看和删除电台里的语言和字库。电台设置：语言列表是英文加电台里的语言
  （自定义数据 “DT” 8，存语言代码）。

## 0.10.0 (2026-11-20)

- M17 channels (firmware with M17, opendmr_mode 0xA6): the mode in the channel and VFO editors, the CSV files
  (Channel Type `M17`); a channel's CAN (0 - 15, column `CAN`). M17 transmits to ALL from the callsign under General.
  Before, an M17 channel read into the CPS and written back became a DMR channel.
  M17 信道（带 M17 的固件，opendmr_mode 0xA6）：信道和 VFO 编辑、CSV（Channel Type `M17`）都可以选；信道的 CAN（0 - 15，
  `CAN` 列）。M17 发射的目的是广播 ALL，源呼号是“常规”里的呼号。以前 M17 信道经 CPS 读写一次会变成 DMR 信道。
- DMR ID database: a sector write that fails is retried at lower cable speeds, and the speed in use is shown while
  writing ([#9](https://github.com/va3bpf/opendmr-cps/pull/9), [#10](https://github.com/va3bpf/opendmr-cps/pull/10)).
  DMR ID 数据库：某个扇区写入失败时自动降低写频线速度重试，写入时显示当前速度。

## 0.9.0 (2026-11-19)

- Themes page: make your own colour themes for the radio (up to 8), recolour a built-in theme or hide it from the
  radio's menu, previewed on the radio's own screens (home, menu, display options, quick menu, FM radio), with a
  warning for colour pairs that may be hard to read. Needs OpenDMR 0.6.0.
  主题页：给电台新建自己的配色（最多 8 个），给自带主题改色或在电台菜单里隐藏，在电台自己的屏幕上（主界面、菜单、显示设置、快捷菜单、
  收音机）预览；对比度太低的颜色会提示。需要 OpenDMR 0.6.0。
- Spanish interface, and the radio's menu language (English, Chinese, Spanish) in the radio settings; thanks to
  vargasmiguel ([#7](https://github.com/va3bpf/opendmr-cps/pull/7)).
  西班牙语界面，电台设置里可以选电台菜单的语言（英文、中文、西班牙语）；感谢 vargasmiguel。

## 0.8.3 (2026-11-18)

- Channels and contacts: delete many at once. Tick them (the box in the header ticks all those the filter shows),
  then "Delete ticked"; deleted channels leave their zones, deleted contacts their TG lists and channels, as one by
  one ([#1](https://github.com/va3bpf/opendmr-cps/issues/1)).
  信道和联系人可以批量删除：勾选（表头的勾选框全选筛选后显示的这些），再点「删除选中」；和逐个删除一样，删掉的信道会从区域里去掉，
  删掉的联系人会从接收组和信道里去掉。

## 0.8.2 (2026-11-18)

- Satellites: the common satellites are now your own list. Add a satellite to it or update it with its frequencies
  (and its TLE when no orbit file has it, e.g. a new satellite with a temporary number), remove one, make a new
  satellite, export the list as a file to share and import one; "Back to the CPS list" undoes it. The list is kept in
  the browser.
  卫星：常用卫星可以改成你自己的列表。把一颗卫星连同它的频率存到常用或更新（轨道文件里没有的卫星，比如刚发射、只有临时编号的，
  连它的 TLE 一起存），从常用移除，新建卫星，把列表导出成文件分享、导入别人的列表；「恢复自带列表」回到 CPS 的。列表存在浏览器里。

## 0.8.1 (2026-11-18)

- DMR IDs: the ContactLists list on GitHub the CPS downloaded is gone (404). The button now downloads radioid.net's
  user.csv (some 17 MB) in the browser, to be opened with "Open a CSV file": radioid.net lets no page read it
  directly. "Download and write" is gone with it ([#5](https://github.com/va3bpf/opendmr-cps/issues/5)).
  DMR ID：CPS 原来下载的 GitHub 上的 ContactLists 列表已经没有了（404）。按钮改成在浏览器里下载 radioid.net 的 user.csv
  （约 17 MB），再用「打开 CSV 文件」打开：radioid.net 不允许网页直接读取。「下载并写入」也随之去掉。
- Channels and CSV import: the airband (108 - 136.9975 MHz, receive only, OpenDMR 0.4.0 and later) is accepted
  ([#3](https://github.com/va3bpf/opendmr-cps/issues/3)).
  信道和 CSV 导入：接受航空频段（108 - 136.9975 MHz，只收，OpenDMR 0.4.0 及以后）。

## 0.8.0 (2026-11-17)

- NXDN channels (firmware with NXDN, opendmr_mode 0xA5): the mode in the channel and VFO editors, the CSV files
  (Channel Type `NXDN`); a channel's RAN (0 - 63, 0: receive any), its contact and TG list.
  NXDN 信道（带 NXDN 的固件，opendmr_mode 0xA5）：信道和 VFO 编辑、CSV（Channel Type `NXDN`）都可以选；信道的 RAN（0 - 63，0
  收全部），以及它的联系人和接收组。
- General: the radio's NXDN ID (1 - 65535, a custom data block "DT" 6); empty: the DMR ID.
  常规：电台的 NXDN ID（1 - 65535，存在自定义数据块 "DT" 6）；留空用 DMR ID。
- Debug page: the radio's receive log (a test firmware with the receive log, e.g. 0.4.1-debug; not in the released
  firmware yet): turn it on or off, see its state, export it as one .rxlog file (only what was recorded: no empty
  flash) to send for an analysis of lost DMR frames, clear it.
  调试页：电台的接收记录（需要带接收记录的测试版固件，如 0.4.1-debug；正式版固件还没有）：开 / 关记录、看状态、导出成一个
  .rxlog 文件（只导出有记录的部分，空白的 flash 不导出）发给开发者分析 DMR 丢帧、清空记录。
- The old-format DMR ID database (for a firmware before 0.4.0) ends below the receive log area (4 MB in the window).
  旧格式的 DMR ID 库（0.4.0 以前的固件用）写到接收记录区之前为止（窗口内 4 MB）。

## 0.7.0 (2026-11-16)

- CSV import / export in the OpenGD77 CPS's format (its File > CSV: Channels.csv, Zones.csv, Contacts.csv,
  TG_Lists.csv, APRS.csv, the same columns and values), so its files import as they are and a channel list from another
  CPS can be edited into them; OpenDMR's settings in columns added at the end (NAC, Step, Force DMO) and Channel Type
  values AM, USB, LSB, P25. Export: one zip of the files; import: the zip or any of the CSV files (UTF-8 or GBK, comma,
  semicolon or tab), Replace or Append as in the OpenGD77 CPS, references by name, nothing changed on an error (each
  listed with its line) (docs/csv.en.md).
  CSV 导入 / 导出，格式和 OpenGD77 CPS 的 File > CSV 一样（Channels.csv、Zones.csv、Contacts.csv、TG_Lists.csv、APRS.csv，
  列和取值都相同）：OpenGD77 的文件可以直接导入，别的软件的信道表改成这个格式也能导入；OpenDMR 多的设置放在最后几列（NAC、步进、
  强制直通），Channel Type 多了 AM、USB、LSB、P25。导出是一个 zip；导入可以选 zip 或任意几个 CSV（UTF-8 或 GBK，逗号、分号或
  Tab 分隔），和 OpenGD77 一样分「替换」「追加」，引用按名称，有错误时什么都不改并列出每个错误的行号（docs/csv.md）。
- APRS page: the 8 APRS configurations (name, SSID, path, icon, comment, fixed position and ambiguity, beacon Tx
  frequency, Transmit QSY, 300 / 1200 baud); a channel's APRS configuration, place and talker alias Tx in its editor.
  A "?" after an item shows its help in a bubble.
  APRS 页面：8 组 APRS 配置（名称、SSID、路径、图标、注释、固定位置和位置模糊、信标发射频率、发送 QSY、300 / 1200 波特）；信道编辑里
  可以选 APRS 配置、填位置、设 Talker Alias 发送。各项后面的「?」点开是说明气泡。
- Scan lockouts page: the VFO frequencies locked out of the scans for good, and the channels with a scan skip flag.
  扫描锁定页面：永久跳过扫描的 VFO 频率，以及设了扫描跳过的信道。
- Faster cable: the codeplug is read packed (firmware 0.4.0 and later; 188 KB in about 1 s instead of 17 - 19 s),
  only the changed sectors are read back before a write, and the cable speed is found in about half a second (the
  speed of each kind of cable remembered).
  写频线更快：码表打包读取（0.4.0 及以后的固件；188 KB 约 1 秒，原来 17 - 19 秒），写入前只回读变了的扇区，写频线速率约半秒就能
  确定（每种写频线的速率会记住）。

## 0.6.0 (2026-11-15)

- DMR IDs in OpenDMR's own format (firmware 0.4.0 and later): callsign, name, city, state and country of every ID,
  RadioID's whole list in about 3.5 MB (the same bytes as the firmware's tools/ids/id_db.py). From ContactLists the
  first name is kept and the country code becomes its name. The cable goes up to 750000 baud while it writes, each
  sector's CRC is compared first and only the changed ones are written: about 3 minutes the first time, some seconds
  when little changed. A radio with an older firmware still gets the OpenGD77 format (16 characters, its CPS's
  defaults); the characters and city options are gone from the page.
  DMR ID 数据库改用 OpenDMR 自己的格式（固件 0.4.0 及以后）：每个 ID 的呼号、名字、城市、州/省和国家，RadioID 的全部名单约
  3.5 MB（和固件的 tools/ids/id_db.py 生成的完全相同）。ContactLists 的名字只留名，国家代码换成国家名。写入时写频线提速到
  750000 波特，先比较每个扇区的 CRC，只写变了的：第一次约 3 分钟，变动少时几秒钟。旧固件的电台仍写 OpenGD77 格式（每条 16 个
  字符，和它的 CPS 默认一样）；页面上不再有字符数和城市选项。

## 0.5.0 (2026-11-13)

- DMR IDs: the radio shows a DMR caller's callsign and name from this database. Download the list the OpenGD77 CPS
  uses (ContactLists on GitHub) or open a CSV (that one, or radioid.net's user.csv); keep only the IDs of some
  countries (their prefixes), 8 to 31 characters each (all the radio shows), the city if wanted;
  the page shows how many fit, the size and the write time, and the text as the radio shows it. Written as the
  OpenGD77 CPS writes it (the same bytes, at 0x50000 and 0xD8000); needs an OpenDMR firmware after 0.3.1, which finds
  it there. Not part of the codeplug file.
  DMR ID 数据库：电台收到 DMR 呼叫时用它显示对方的呼号和名字。可以下载 OpenGD77 CPS 用的列表（GitHub 上的
  ContactLists），也可以打开 CSV 文件（这个列表，或 radioid.net 的 user.csv）；
  可以只保留某些国家的 ID（按开头的国家代码），每条 8 到 31 个字符（电台最多显示这么多），可加城市；页面显示能存多少条、大小、写入时间，
  以及在电台上的显示效果。写法和 OpenGD77 CPS 完全一样（同样的字节，写在 0x50000 和 0xD8000）；需要 OpenDMR
  0.3.1 之后的固件才能读到。不包含在码表文件里。

## 0.4.0 (2026-11-12)

- P25 channels and VFOs (firmware with P25): the mode P25, its NAC (12 bits in hex, 293 by default, F7E receives any)
  in place of the colour code and timeslot; the contact and TG list as for DMR. Stored as the firmware does: a digital
  channel with byte 37 = 0xA4, the NAC in bytes 44 (low 8 bits) and 42 (high 4, tagged 0xA0). The OpenGD77 CPS shows
  such a channel as DMR.
  P25 信道和 VFO（支持 P25 的固件）：模式 P25，NAC（12 位十六进制，默认 293，F7E 收所有）代替色码和时隙；联系人和
  组列表同 DMR。存法和固件一致：数字信道，第 37 字节 0xA4，NAC 在第 44 字节（低 8 位）和第 42 字节（高 4 位，标记
  0xA0）。OpenGD77 的 CPS 会把这种信道显示成 DMR。
- Power levels of the firmware after 0.2.0: 50mW, 500mW, 1W, 2W, 3W, 4W, 5W, 7W, 10W, +W- (1W / 4W / 10W the stock
  Low / Middle / High; the same codeplug byte was named 50mW - 5W before). VFO A / B have their own power; Radio
  settings has the default power, which a new channel starts with, and a button to apply it to every channel and VFO.
  The unused power class (5W / 10W) setting is gone. A VFO not valid in the file (a new codeplug) is a plain default
  one, not Rx only with VOX and a 3825 s TOT.
  固件 0.2.0 之后的功率档：50mW、500mW、1W、2W、3W、4W、5W、7W、10W、+W-（1W / 4W / 10W 为原厂低 / 中 / 高）。
  VFO A / B 各有自己的功率；电台设置里有默认功率（新建信道从它复制），并可一键应用到所有信道和 VFO。去掉了没用的
  「功率档 5W/10W」设置。新码表里无效的 VFO 改为正常的默认值（不再是只收、声控、TOT 3825 秒）。
- `opendmr-cps.html`: the whole CPS in one file, opened by double-clicking it (made by `release.py`: minified and packed, 44 KB); `start.bat` starts
  serve.py and opens the page. Opening `index.html` from disk now says how to open it instead.
  `opendmr-cps.html`：整个 CPS 合成一个文件，双击即可使用（由 `release.py` 生成，压缩后 44 KB）；`start.bat` 启动 serve.py 并打开页面。
  从磁盘直接打开 `index.html` 时会提示正确的打开方式。

## 0.3.0 (2026-11-10)

- Satellites, simpler: one table of all the amateur satellites (the common ones first, frequencies known); tick one to
  put it in the radio, click one to see or edit it (an unticked one too: its edits go in with it). Select all the
  common ones; Update fetches the list and the orbits again; a search.
  卫星页简化：一张表列出所有业余卫星（常用的在前，频率已知）；勾选即加入电台，点击查看或编辑（未勾选的也能编辑，
  勾选时带上编辑的内容）。全选常用卫星；「更新」重新下载列表和轨道；搜索。
- Orbits come by themselves: when the page opens and again before writing, from AMSAT (through serve.py), else
  CelesTrak, else the TLE API. Old or missing orbits are named; reading a radio whose orbits are over 14 days old says so.
  轨道自动下载：打开页面时和写入前，依次从 AMSAT（经 serve.py）、CelesTrak、TLE API 获取；过期或缺少的会提示；
  读电台时如果电台里的轨道超过 14 天会提醒。
- 18 common satellites (AMSAT's FM list): ISS, SO-50, AO-91, AO-123, PO-101, IO-86, LilacSat, AO-27, SONATE-2,
  TEVEL2-1 to 9. The ISS preset fixed: its FM repeater is 145.990 up (67 Hz) / 437.800 down.
  18 颗常用卫星（AMSAT FM 卫星表）；修正 ISS：FM 中继上行 145.990（67 Hz）/ 下行 437.800。
- serve.py: serves the page and fetches AMSAT's orbit file for it (`py serve.py`).
  serve.py：本地启动页面，并替页面下载 AMSAT 的轨道文件。

## 0.2.0 (2026-11-10)

- Satellites: up to 25 (the radio's limit), with name, voice / APRS / other frequencies, CTCSS and arm tone, and the
  orbit (TLE). Presets for the FM satellites and the ISS; "Update orbits" fetches the TLEs from CelesTrak (one at a
  time, a failed one retried, the reason shown), or paste TLE text. Adding presets fetches their orbits; writing
  warns about satellites without one. Only the satellite block of the custom data is written.
  卫星：最多 25 颗（电台上限），名称、话音 / APRS / 其他频率、CTCSS 和激活亚音、轨道（TLE）。预设常用 FM 卫星和
  ISS；「更新轨道」从 CelesTrak 下载 TLE（逐颗下载，失败重试一次，显示原因），也可以粘贴 TLE。添加预设时自动下载
  轨道；写入前提醒没有轨道数据的卫星。只写自定义数据区里的卫星数据块。
- The radio's firmware version (status bar, General page).
  显示电台固件版本（状态栏、常规页）。

## 0.1.0 (2026-11-10)

First version. 第一个版本。

- Channels (FM, DMR, AM, USB, LSB), zones, contacts, TG lists, the two VFOs, callsign and DMR ID.
  信道（FM / DMR / AM / USB / LSB）、区域、联系人、TG 列表、两个 VFO、呼号和 DMR ID。
- The radio's own menu settings: general, radio, display, sound, APRS (OpenGD77 CPS can't edit them).
  电台菜单里的设置：通用、电台、显示、声音、APRS（OpenGD77 CPS 改不了这些）。
- Names in GB2312, as the radio shows them: Chinese names work.
  名称按 GB2312 写入，中文信道名正常显示。
- Read / write the radio over Web Serial (Chrome, Edge). A write changes only the codeplug's ranges (and the
  settings when they were edited), and only the 4 KB sectors that differ; the radio restarts to load it.
  通过 Web Serial 读写电台（Chrome / Edge）。写入只改码表部分（改过设置时也写设置），只写有变化的 4 KB 扇区，
  写完电台重启生效。
- Codeplug files of its own (`.opendmr`).
  自己的码表文件格式（`.opendmr`）。
- 中文 / English interface.
