# labs.wakayama.ninja 構成メモ

`labs.wakayama.ninja` は、既存の `wakayama.ninja` と同じリポジトリ・同じVPSで配信する。

## リポジトリ側

- `apps/` は引き続き `https://wakayama.ninja/` 用。
- `labs/` は `https://labs.wakayama.ninja/` 用。
- `shared/` は両方に配信し、各公開ルートの `/shared/` で参照できるようにする。
- `tools/build-partials.js` は通常実行時に `apps/` と `labs/` の両方を処理する。
- `labs/sites.json` が labs トップカードのソース。
- `<!-- LABS:cards -->` から `<!-- /LABS:cards -->` の間は `labs/sites.json` から生成する。
- labs のナビとフッターは `_partials/labsNav.html` と `_partials/labsFooter.html` を使う。

GitHub Actions の配信先:

```text
apps/    -> /var/www/html/
shared/  -> /var/www/html/shared/
labs/    -> /var/www/labs/
shared/  -> /var/www/labs/shared/
```

## DNS

DNS 管理画面で `labs` の A レコードを VPS の IPv4 アドレスに向ける。

```text
type: A
host: labs
value: <VPS IPv4>
```

2026-06-29 時点では、`labs.wakayama.ninja` は `157.230.254.37` に解決される。

## nginx

`labs.wakayama.ninja` は既存の `wakayama.ninja` 用 `server` ブロックとは別にする。

```nginx
server {
    server_name labs.wakayama.ninja;
    root /var/www/labs;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    error_page 404 /shared/404.html;
}
```

実際のVPSでは certbot により HTTPS 用の `listen` と証明書設定が追記されている。

## 初回サーバー作業

デプロイ用ユーザーが `/var/www/labs/` に書き込める必要がある。
VPS 確認時点では `/var/www` が `root:root` だったため、初回だけ以下を実行した。

```bash
sudo mkdir -p /var/www/labs/shared
sudo chown -R yuma:yuma /var/www/labs
```

TLS 証明書は取得済み。

```bash
sudo certbot --nginx -d labs.wakayama.ninja
```

証明書の保存先:

```text
/etc/letsencrypt/live/labs.wakayama.ninja/fullchain.pem
/etc/letsencrypt/live/labs.wakayama.ninja/privkey.pem
```

## 2026-06-29 時点の確認

- SSH alias: `wakayama`
- VPS user: `yuma`
- `/var/www/html` は `yuma:yuma`。
- `/var/www/labs` は `yuma:yuma`。
- certbot は `/usr/bin/certbot` に存在する。
- `https://labs.wakayama.ninja/` は `200 OK`。
- `https://labs.wakayama.ninja/shared/shared.css` は `200 OK`。
