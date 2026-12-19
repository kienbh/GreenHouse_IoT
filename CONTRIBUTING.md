# Contributing

Thanks for helping! This repo is used for teaching (BCSE, Vietnam Japan University), so changes must keep the labs working.

1. Open an issue first for larger changes (new hardware, new lab, changed topics).
2. Keep the folder layout: `firmware/`, `app/`, `mqtt_broker/`, `lab_nhom/`, `firmware_sleep/` and `vidu3/` are referenced by lab sheets. Do not rename them.
3. Before a pull request:
   - `cd app && npm ci && npm test`
   - `cd firmware && cp src/secrets.example.h src/secrets.h && pio run`
   - if you changed pins, update `firmware/src/config.h`, `docs/wiring.md` and `tools/gen_wiring_svg.py`, then regenerate `docs/img/wiring-overview.svg/.png`.
4. **Never commit secrets**: `secrets.h`, `.env`, `accounts*.local`, `*.key`, `passwd`, or files under `data/`. Use the `*.example` files and placeholders such as `DOI_MAT_KHAU` and `192.168.1.10`. See [docs/security.md](docs/security.md).
5. Code comments may be Vietnamese or English; user-facing docs have an English and a Vietnamese version where possible.
6. Web simulator changes go in `web/` (deployed to GitHub Pages).

By contributing you agree that your contribution is released under the [MIT License](LICENSE).
