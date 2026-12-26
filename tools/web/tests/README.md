# Web tests (no radio needed)

The flasher's protocols, run against simulated radios (Node 18 or later).

```bash
node tools/web/tests/test-updater.mjs     # the update program protocol (js/radio/updater.js)
node tools/web/tests/test-bootloader.mjs  # the chip bootloader, read, check and restore (js/radio/bootloader.js)
node tools/web/tests/test-screen.mjs      # the 'T' text frames for the radio's screen (js/radio/screen.js)
node tools/web/tests/test-i18n.mjs        # the interface languages: keys and placeholders as en.js's (js/lang/)
node tools/web/tests/test-codeplug-validation.mjs  # the review before a write (js/codeplug/validate.js)
node tools/web/tests/test-custom-data.mjs  # changed custom data blocks placed by type in the radio's chain (js/codeplug/codeplug.js)
node tools/web/tests/test-sms-deletes.mjs  # text messages deleted: written, one deleted during a write kept for the next (js/ui/radio.js)
node tools/web/tests/test-vfo-power.mjs    # a VFO's power 0 shown as the default, kept 0 until one is picked (js/ui/pages/channels.js)
node tools/web/tests/test-unsaved.mjs      # the marks of changes not saved to a file or not written to the radio (js/ui/state.js)
node tools/web/tests/test-dstar-lists.mjs  # D-STAR repeaters and contacts blocks, a channel's repeater number (js/codeplug/dstar_lists.js)
node tools/web/tests/test-tg-lists-64.mjs  # TG lists up to 64: places 33 .. 64 in their custom data block (js/codeplug/tg_more.js)
```

The simulated radios are in the test files: `SimRadio` answers the update program's requests (`DUUPD!`, `L`, `J`, `S`,
`C`, `W`, `P`, `B`), `SimBoot` answers the chip bootloader's (`02 24 00 03`, the 256-byte blocks, `DMP1`, `R`, `C`, `X`).
They check what the page writes and reads, not the radio's own behaviour: for that, OpenDMR's `tools/debug/fw_update.py`
and `tools/backup/dm32_dump.py` speak the same protocols.
