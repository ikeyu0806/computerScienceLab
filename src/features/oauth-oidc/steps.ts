import type { Localized } from '../../i18n'
import type { SequenceActor, SequenceMessage } from '../../components/SequenceDiagram'

export const ACTORS: SequenceActor[] = [
  { id: 'ub', label: { ja: 'ユーザー / ブラウザ', en: 'User / Browser' }, color: '#0d9488' },
  { id: 'client', label: { ja: 'クライアントアプリ', en: 'Client app' }, color: '#4f46e5' },
  { id: 'as', label: { ja: '認可サーバ (OP)', en: 'Authorization server' }, color: '#7c3aed' },
  { id: 'rs', label: { ja: 'リソースサーバ', en: 'Resource server' }, color: '#be185d' },
]

export interface OAuthStep {
  msg: SequenceMessage
  title: Localized
  body: Localized
  fields?: { name: string; desc: Localized }[]
}

export const STEPS: OAuthStep[] = [
  {
    msg: {
      phase: { ja: '認可リクエストの準備', en: 'Preparing the authorization request' },
      from: 'client',
      to: 'client',
      self: true,
      label: { ja: 'verifier / challenge を生成', en: 'Generate verifier / challenge' },
      detail: { ja: 'state, nonce も生成', en: 'also state, nonce' },
    },
    title: { ja: 'PKCE の値と state / nonce を作る', en: 'Create PKCE values, state and nonce' },
    body: {
      ja: 'クライアントは暗号論的乱数で code_verifier (43〜128 文字) を作り、code_challenge = BASE64URL(SHA-256(code_verifier)) を計算します (S256, RFC 7636)。あわせて CSRF 対策の state と、リプレイ対策の nonce も作り、verifier / state / nonce はこのセッションに保存します。',
      en: 'The client generates a code_verifier (43-128 chars) from a CSPRNG and computes code_challenge = BASE64URL(SHA-256(code_verifier)) (S256, RFC 7636). It also creates state (CSRF protection) and nonce (replay protection) and keeps verifier / state / nonce in its session.',
    },
  },
  {
    msg: {
      from: 'ub',
      to: 'as',
      label: { ja: 'GET /authorize', en: 'GET /authorize' },
      detail: { ja: 'response_type=code & code_challenge …', en: 'response_type=code & code_challenge …' },
    },
    title: { ja: '認可エンドポイントへリダイレクト', en: 'Redirect to the authorization endpoint' },
    body: {
      ja: 'クライアントはブラウザを認可サーバの /authorize へ 302 でリダイレクトします。この URL にパラメータが乗ります。',
      en: 'The client redirects the browser (302) to the authorization server\'s /authorize. The parameters ride on that URL.',
    },
    fields: [
      { name: 'response_type=code', desc: { ja: '認可コードフローを使う', en: 'Use the authorization code flow' } },
      { name: 'client_id', desc: { ja: '事前登録したクライアントの識別子', en: 'Identifier of the pre-registered client' } },
      { name: 'redirect_uri', desc: { ja: '戻り先。登録済み URI と完全一致が必要', en: 'Return URL; must exactly match a registered URI' } },
      { name: 'scope=openid profile', desc: { ja: 'openid が付くと OIDC (ID トークンが返る)', en: 'openid makes it OIDC (an ID token is returned)' } },
      { name: 'state', desc: { ja: 'CSRF 対策。戻りで同じ値を確認', en: 'CSRF protection; verified on return' } },
      { name: 'nonce', desc: { ja: 'ID トークンに入り、リプレイを防ぐ (OIDC)', en: 'Ends up in the ID token; prevents replay (OIDC)' } },
      { name: 'code_challenge', desc: { ja: 'verifier のハッシュ', en: 'Hash of the verifier' } },
      { name: 'code_challenge_method=S256', desc: { ja: 'SHA-256 方式。plain は使わない', en: 'SHA-256 method; avoid plain' } },
    ],
  },
  {
    msg: {
      from: 'as',
      to: 'ub',
      dashed: true,
      label: { ja: 'ログイン・同意画面', en: 'Login & consent screen' },
    },
    title: { ja: '認可サーバがログインと同意を求める', en: 'The server asks for login and consent' },
    body: {
      ja: 'ユーザーは認可サーバのドメイン上で認証します (パスワードやパスキーなど)。クライアントアプリはユーザーのパスワードを一切見ません。これが OAuth の根本的な目的です。',
      en: 'The user authenticates on the authorization server\'s own domain (password, passkey, ...). The client app never sees the password; that is the point of OAuth.',
    },
  },
  {
    msg: {
      from: 'ub',
      to: 'as',
      label: { ja: '認証 + 同意', en: 'Authenticate + consent' },
      detail: { ja: 'openid profile を許可', en: 'allow openid profile' },
    },
    title: { ja: 'ユーザーが認証し、スコープに同意', en: 'The user authenticates and approves scopes' },
    body: {
      ja: '認可サーバは認可コードを発行し、code_challenge をそのコードに紐づけて保存します。',
      en: 'The authorization server issues an authorization code and stores the code_challenge bound to it.',
    },
  },
  {
    msg: {
      phase: { ja: '認可コードの受け取り', en: 'Receiving the authorization code' },
      from: 'as',
      to: 'ub',
      dashed: true,
      label: { ja: '302 redirect_uri?code&state', en: '302 redirect_uri?code&state' },
    },
    title: { ja: 'code と state を付けてリダイレクト', en: 'Redirect back with code and state' },
    body: {
      ja: '認可コードは短寿命・1 回限りです。ブラウザ (URL) 経由で渡るので漏れうる前提で、後段の PKCE がこのコードの横取りを無効化します。',
      en: 'The code is short-lived and single-use. It travels through the browser (the URL), so it may leak; PKCE in the next stage makes a stolen code useless.',
    },
  },
  {
    msg: {
      from: 'ub',
      to: 'client',
      label: { ja: 'GET /callback?code=…&state=…', en: 'GET /callback?code=…&state=…' },
    },
    title: { ja: 'ブラウザがコールバックを呼ぶ', en: 'The browser hits the callback' },
    body: {
      ja: 'ブラウザが redirect_uri に遷移し、クライアントが code と state を受け取ります。',
      en: 'The browser navigates to redirect_uri and the client receives code and state.',
    },
  },
  {
    msg: {
      from: 'client',
      to: 'client',
      self: true,
      label: { ja: 'state を照合', en: 'Check state' },
      detail: { ja: '保存した値と一致?', en: 'matches the stored one?' },
    },
    title: { ja: 'state の確認', en: 'Verify state' },
    body: {
      ja: '戻ってきた state がセッションに保存した値と一致しなければ中止します。攻撃者が用意した認可コードを被害者のセッションに差し込む CSRF (ログイン CSRF) を防ぎます。',
      en: 'If the returned state differs from the stored value, abort. This stops an attacker from injecting their own authorization code into the victim\'s session (login CSRF).',
    },
  },
  {
    msg: {
      phase: { ja: 'トークン交換 (バックチャネル)', en: 'Token exchange (back channel)' },
      from: 'client',
      to: 'as',
      label: { ja: 'POST /token', en: 'POST /token' },
      detail: { ja: 'grant_type, code, redirect_uri, code_verifier', en: 'grant_type, code, redirect_uri, code_verifier' },
    },
    title: { ja: 'コードと code_verifier でトークンを要求', en: 'Exchange code + code_verifier for tokens' },
    body: {
      ja: 'クライアントは TLS で認可サーバのトークンエンドポイントに直接 POST します。ここで初めて code_verifier の元の値を送ります。パブリッククライアントは client_id だけ、機密クライアントはさらにクライアント認証を行います。',
      en: 'The client POSTs directly to the token endpoint over TLS and only now reveals the original code_verifier. Public clients send just client_id; confidential clients also authenticate.',
    },
    fields: [
      { name: 'grant_type', desc: { ja: 'authorization_code', en: 'authorization_code' } },
      { name: 'code', desc: { ja: '受け取った認可コード', en: 'The received authorization code' } },
      { name: 'redirect_uri', desc: { ja: '認可リクエストと同じ値', en: 'Same value as in the authorization request' } },
      { name: 'code_verifier', desc: { ja: 'チャレンジの元になった乱数', en: 'The random value behind the challenge' } },
    ],
  },
  {
    msg: {
      from: 'as',
      to: 'as',
      self: true,
      label: { ja: 'PKCE を検証', en: 'Verify PKCE' },
      detail: { ja: 'SHA-256(verifier) = challenge ?', en: 'SHA-256(verifier) = challenge ?' },
    },
    title: { ja: '認可サーバが PKCE を検証', en: 'Server verifies PKCE' },
    body: {
      ja: 'BASE64URL(SHA-256(code_verifier)) が保存済みの code_challenge と一致するか、コードが未使用か、redirect_uri が一致するかを確認します。code を盗んだ攻撃者は verifier を知らないので、ここで失敗します。',
      en: 'It checks that BASE64URL(SHA-256(code_verifier)) equals the stored code_challenge, that the code is unused, and that redirect_uri matches. An attacker who stole the code does not know the verifier and fails here.',
    },
  },
  {
    msg: {
      from: 'as',
      to: 'client',
      dashed: true,
      label: { ja: 'id_token + access_token', en: 'id_token + access_token' },
      detail: { ja: 'token_type=Bearer, expires_in', en: 'token_type=Bearer, expires_in' },
    },
    title: { ja: 'ID トークンとアクセストークンを返す', en: 'Return ID token and access token' },
    body: {
      ja: 'OIDC では scope に openid があると ID トークン (JWT) が加わります。ID トークンは「誰がいつどう認証されたか」をクライアントに伝えるもの、アクセストークンは API を呼ぶためのものです。用途を混同しないでください。',
      en: 'With OIDC the openid scope adds an ID token (JWT). The ID token tells the client who was authenticated, when and how; the access token is for calling APIs. Do not mix up their purposes.',
    },
  },
  {
    msg: {
      from: 'client',
      to: 'client',
      self: true,
      label: { ja: 'ID トークンを検証', en: 'Validate the ID token' },
      detail: { ja: 'iss, aud, exp, nonce, 署名', en: 'iss, aud, exp, nonce, signature' },
    },
    title: { ja: 'ID トークンの検証', en: 'ID token validation' },
    body: {
      ja: 'OIDC Core 3.1.3.7 に従い、署名を JWKS の公開鍵で検証し、iss が期待する発行者、aud に自分の client_id を含む、exp が未来、nonce が送ったものと一致、を確認します。デコードするだけでは検証になりません。',
      en: 'Per OIDC Core 3.1.3.7: verify the signature with the JWKS public key, iss is the expected issuer, aud contains your client_id, exp is in the future, and nonce equals what you sent. Decoding alone is not validation.',
    },
  },
  {
    msg: {
      phase: { ja: 'API 呼び出し', en: 'Calling the API' },
      from: 'client',
      to: 'rs',
      label: { ja: 'GET /api/resource', en: 'GET /api/resource' },
      detail: { ja: 'Authorization: Bearer <access_token>', en: 'Authorization: Bearer <access_token>' },
    },
    title: { ja: 'Bearer トークンで API を呼ぶ', en: 'Call the API with the Bearer token' },
    body: {
      ja: 'アクセストークンを Authorization ヘッダーで送ります (RFC 6750)。リソースサーバはトークンの署名・有効期限・スコープ・audience を確認して可否を決めます。Bearer は持っている人が使えるので、TLS と短い有効期限が前提です。',
      en: 'The access token goes in the Authorization header (RFC 6750). The resource server checks signature, expiry, scope and audience. A bearer token works for whoever holds it, so TLS and short lifetimes matter.',
    },
  },
  {
    msg: {
      from: 'rs',
      to: 'client',
      dashed: true,
      label: { ja: '200 OK + データ', en: '200 OK + data' },
    },
    title: { ja: 'リソースを返す', en: 'Resource returned' },
    body: {
      ja: 'スコープの範囲内でデータが返ります。これで、パスワードを渡さずに認証・認可が完了しました。',
      en: 'Data within the granted scope comes back. Authentication and authorization are done without handing over the password.',
    },
  },
]
