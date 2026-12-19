# Security

The greenhouse is a teaching system on a lab LAN, but it is set up the way a real deployment should be (Bài 8). Keep it that way when you fork it.

## What is protected

| Layer | Measure | Where |
|---|---|---|
| Transport | MQTT over TLS 1.2 on port 8883. Your own CA (`mqtt_broker/tls/make-certs.sh`); the server certificate names the PC's IP/hostname; the ESP32 verifies the broker with the CA in `firmware/src/ca_cert.h` | `mqtt_broker/mosquitto.conf` |
| Broker accounts | no anonymous access on 8883; one account per role/device: `app` (service, the only account allowed to publish `cmd`), `viewer` (read only), `esp32-01`, `sim-01`, `sleep-01` (each writes only its own branch and reads only its own `cmd`) | `mqtt_broker/setup.sh`, `mqtt_broker/acl` |
| Plain port 1883 | only for the group lab: anonymous, limited by `acl_lab` to `vju/iot/#`; greenhouse accounts cannot log in there, so their passwords never travel unencrypted | `mqtt_broker/acl_lab` |
| Dashboard | login with roles `viewer` / `operator` / `admin`; HTTP only on localhost, HTTPS (port 3443) on the LAN; audit log of commands | `app/auth.js`, `app/tools/user.js` |
| Device | commands are checked again on the ESP32 (safety lock, pump state machine, run limit, lease); de-duplication by `cmd_id` | `firmware/src/main.cpp` |

Test the ACL: `mqtt_broker/test-acl.sh` (12 cases, results in `docs/ket-qua/bai8-tls-acl.txt`).

## Secrets: never commit

These files are created on your machine and are listed in `.gitignore`:

| File | Contains |
|---|---|
| `firmware/src/secrets.h`, `firmware_sleep/src/sleep_secrets.h` | Wi-Fi SSID/password, broker IP, MQTT password |
| `app/.env`, `lab_nhom/dashboard/.env` | MQTT passwords, settings |
| `mqtt_broker/passwd`, `mqtt_broker/accounts.local` | broker password hashes / generated passwords |
| `app/data/accounts-app.local` | dashboard accounts |
| `mqtt_broker/tls/*.key` | CA and server private keys |
| `app/data/`, `app/backups/`, `mqtt_broker/data/`, `mqtt_broker/log/` | runtime data and logs |

Commit only the `*.example` files with placeholders (`DOI_MAT_KHAU`, `TEN_WIFI`, `192.168.1.10`). Before pushing, run:

```sh
git status --ignored            # secrets should appear only as ignored files
git grep -nE "PRIVATE KEY|STA_PASS|MQTT_PASS" -- . ':!*package-lock.json'   # only placeholders may appear
```

If a secret was pushed: rotate it first (`mqtt_broker/setup.sh <user> <new-password>`, new certificates with `make-certs.sh`), then clean history.

## Checklist before a demo or handing in

- `SHOW_TEST_PASSWORDS=0` in `app/.env` (the login page shows test passwords only when 1 **and** opened on the app PC itself).
- Change `AP_PASS` (`12345678`) in `firmware/src/config.h` if the ESP32 access point is used outside the lab.
- Generate your own CA and server certificate on each new PC (`make-certs.sh`, `ca-header.sh`); the certificates in this repo are lab examples.
- Do not put passwords or tokens in MQTT payloads: the app stores every payload as-is in SQLite.
- Keep the broker on the lab LAN; do not port-forward 1883/8883 to the internet.

## Reporting a problem

Please open a GitHub issue without secrets, or email the maintainer (see README credits) for anything sensitive.
