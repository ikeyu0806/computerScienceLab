import type { Localized } from '../../i18n'
import type { SequenceActor, SequenceMessage } from '../../components/SequenceDiagram'

export type FlowMode = 'register' | 'authenticate'

export const ACTORS: SequenceActor[] = [
  { id: 'user', label: { ja: 'ユーザー', en: 'User' }, color: '#0d9488' },
  { id: 'auth', label: { ja: '認証器', en: 'Authenticator' }, color: '#7c3aed' },
  { id: 'browser', label: { ja: 'ブラウザ', en: 'Browser' }, color: '#4f46e5' },
  { id: 'rp', label: { ja: 'RP サーバ', en: 'Relying Party' }, color: '#be185d' },
]

export interface FlowStep {
  msg: SequenceMessage
  title: Localized
  body: Localized
  fields?: { name: string; desc: Localized }[]
}

const register: FlowStep[] = [
  {
    msg: {
      phase: { ja: 'チャレンジの発行', en: 'Challenge issuance' },
      from: 'browser',
      to: 'rp',
      label: { ja: '登録開始', en: 'Start registration' },
      detail: { ja: 'ユーザー名など', en: 'username etc.' },
    },
    title: { ja: '登録を始める', en: 'Start registration' },
    body: {
      ja: 'ユーザーがサイト上で「パスキーを作成」を押します。ブラウザはサーバへ登録開始を伝えます。この時点で秘密情報は何も送られません。',
      en: 'The user presses "Create a passkey". The browser tells the server to begin registration. No secret is sent at this point.',
    },
  },
  {
    msg: {
      from: 'rp',
      to: 'browser',
      dashed: true,
      label: { ja: 'CreationOptions', en: 'CreationOptions' },
      detail: { ja: 'challenge, rp.id, user, pubKeyCredParams', en: 'challenge, rp.id, user, pubKeyCredParams' },
    },
    title: { ja: 'サーバがチャレンジを発行', en: 'Server issues a challenge' },
    body: {
      ja: 'サーバは暗号論的乱数のチャレンジ (16 バイト以上推奨) を作り、セッションに紐づけて保存し、登録オプションとして返します。チャレンジは使い捨てで、リプレイ攻撃を防ぎます。',
      en: 'The server generates a cryptographically random challenge (at least 16 bytes recommended), stores it against the session, and returns it as registration options. It is single-use and prevents replay.',
    },
    fields: [
      { name: 'challenge', desc: { ja: 'サーバが発行する使い捨ての乱数', en: 'Single-use random value from the server' } },
      { name: 'rp.id', desc: { ja: '資格情報を紐づけるドメイン (例: example.com)', en: 'Domain the credential is scoped to (e.g. example.com)' } },
      { name: 'user.id', desc: { ja: '不透明なユーザーハンドル。メールアドレス等の個人情報は入れない', en: 'Opaque user handle; do not put PII such as an email here' } },
      { name: 'pubKeyCredParams', desc: { ja: '受け付けるアルゴリズム。ES256 (-7)、RS256 (-257) など', en: 'Accepted algorithms, e.g. ES256 (-7), RS256 (-257)' } },
      { name: 'authenticatorSelection', desc: { ja: 'residentKey / userVerification の希望', en: 'residentKey / userVerification preferences' } },
    ],
  },
  {
    msg: {
      from: 'browser',
      to: 'browser',
      self: true,
      label: { ja: 'clientDataJSON を組み立て', en: 'Build clientDataJSON' },
    },
    title: { ja: 'ブラウザが clientDataJSON を作る', en: 'Browser builds clientDataJSON' },
    body: {
      ja: 'navigator.credentials.create() が呼ばれると、ブラウザ自身が clientDataJSON を作ります。ここに入る origin はページから偽装できません。ブラウザが実際の接続先から決めるためで、これがフィッシング耐性の核心です。',
      en: 'When navigator.credentials.create() is called, the browser itself builds clientDataJSON. The origin in it cannot be spoofed by the page, because the browser fills it in from the real site. This is the heart of phishing resistance.',
    },
    fields: [
      { name: 'type', desc: { ja: '"webauthn.create" (認証時は "webauthn.get")', en: '"webauthn.create" ("webauthn.get" when authenticating)' } },
      { name: 'challenge', desc: { ja: '手順 2 のチャレンジ (base64url)', en: 'The challenge from step 2 (base64url)' } },
      { name: 'origin', desc: { ja: '例: https://example.com。ブラウザが設定する', en: 'e.g. https://example.com, set by the browser' } },
      { name: 'crossOrigin', desc: { ja: 'iframe などクロスオリジンからの呼び出しか', en: 'Whether called from a cross-origin frame' } },
    ],
  },
  {
    msg: {
      from: 'browser',
      to: 'auth',
      label: { ja: 'authenticatorMakeCredential', en: 'authenticatorMakeCredential' },
      detail: { ja: 'rpId, SHA-256(clientDataJSON), user', en: 'rpId, SHA-256(clientDataJSON), user' },
    },
    title: { ja: 'ブラウザが認証器に鍵の作成を依頼', en: 'Browser asks the authenticator to create a key' },
    body: {
      ja: 'ブラウザは CTAP (外部認証器) またはプラットフォーム API 経由で、RP ID と clientDataJSON のハッシュを認証器へ渡します。認証器には生の clientDataJSON ではなくハッシュだけが渡ります。',
      en: 'Over CTAP (roaming authenticators) or a platform API, the browser hands the RP ID and the hash of clientDataJSON to the authenticator. The authenticator only sees the hash, not the raw clientDataJSON.',
    },
  },
  {
    msg: {
      from: 'auth',
      to: 'user',
      dashed: true,
      label: { ja: 'ユーザー検証を要求', en: 'Request user verification' },
      detail: { ja: '生体認証 / PIN / 端末ロック', en: 'biometric / PIN / device lock' },
    },
    title: { ja: 'ユーザー検証 (UV)', en: 'User verification (UV)' },
    body: {
      ja: '認証器は指紋・顔・PIN などで本人確認を求めます。userVerification が preferred なら、できれば検証し、できなくても続行します。結果は authenticatorData のフラグ UP / UV に反映されます。',
      en: 'The authenticator asks for a fingerprint, face or PIN. With userVerification "preferred" it verifies if it can and otherwise continues. The result is reflected in the UP / UV flags of authenticatorData.',
    },
    fields: [
      { name: 'UP', desc: { ja: 'User Present。タッチなどで人が操作した', en: 'User Present: a person interacted (e.g. touch)' } },
      { name: 'UV', desc: { ja: 'User Verified。生体や PIN で本人確認済み', en: 'User Verified: biometrics or PIN confirmed identity' } },
    ],
  },
  {
    msg: {
      from: 'user',
      to: 'auth',
      label: { ja: '指紋 / 顔 / PIN', en: 'Fingerprint / face / PIN' },
    },
    title: { ja: 'ユーザーが承認', en: 'User approves' },
    body: {
      ja: '生体情報や PIN は認証器の内部で照合され、サーバにもブラウザにも送られません。',
      en: 'Biometrics and PINs are matched inside the authenticator and never sent to the server or the browser.',
    },
  },
  {
    msg: {
      from: 'auth',
      to: 'auth',
      self: true,
      label: { ja: '鍵ペアを生成', en: 'Generate key pair' },
      detail: { ja: '秘密鍵は認証器内に留まる', en: 'private key stays inside' },
    },
    title: { ja: 'RP ごとの鍵ペアを生成', en: 'Generate a per-RP key pair' },
    body: {
      ja: '認証器は rpId 専用の新しい鍵ペア (例: ES256 = ECDSA P-256) と資格情報 ID を作ります。秘密鍵は認証器 (セキュアエレメント / TPM / クラウド同期なら暗号化された保管庫) の外へ平文では出ません。サイトごとに別の鍵なので、サイト間で追跡されません。',
      en: 'The authenticator creates a fresh key pair (e.g. ES256 = ECDSA P-256) and a credential ID scoped to the rpId. The private key never leaves the authenticator in plaintext (secure element, TPM, or an end-to-end encrypted vault for synced passkeys). Keys are per site, so they cannot be used to track you across sites.',
    },
  },
  {
    msg: {
      from: 'auth',
      to: 'browser',
      dashed: true,
      label: { ja: 'attestationObject', en: 'attestationObject' },
      detail: { ja: 'authData (公開鍵, credentialId), fmt, attStmt', en: 'authData (public key, credentialId), fmt, attStmt' },
    },
    title: { ja: '認証器が attestationObject を返す', en: 'Authenticator returns attestationObject' },
    body: {
      ja: 'attestationObject は CBOR で、authData と、認証器が本物であることを示す attStmt (fmt) を含みます。多くのサイトは attestation: "none" を使い、認証器の出自を問いません。',
      en: 'The attestationObject is CBOR containing authData and an attStmt (fmt) that vouches for the authenticator. Most sites use attestation "none" and do not care where the authenticator came from.',
    },
    fields: [
      { name: 'rpIdHash', desc: { ja: 'SHA-256(rpId)。32 バイト', en: 'SHA-256(rpId), 32 bytes' } },
      { name: 'flags', desc: { ja: 'UP(0x01) UV(0x04) BE(0x08) BS(0x10) AT(0x40) ED(0x80)', en: 'UP(0x01) UV(0x04) BE(0x08) BS(0x10) AT(0x40) ED(0x80)' } },
      { name: 'BE / BS', desc: { ja: 'BE: 同期できるパスキーか。BS: 現在バックアップ済みか', en: 'BE: backup eligible (syncable). BS: currently backed up' } },
      { name: 'signCount', desc: { ja: '署名カウンタ (32 bit)。同期パスキーは 0 のままのことが多い', en: '32-bit signature counter; often stays 0 for synced passkeys' } },
      { name: 'attestedCredentialData', desc: { ja: 'AAGUID + credentialId + COSE 形式の公開鍵', en: 'AAGUID + credentialId + COSE-encoded public key' } },
    ],
  },
  {
    msg: {
      from: 'browser',
      to: 'rp',
      label: { ja: 'PublicKeyCredential', en: 'PublicKeyCredential' },
      detail: { ja: 'id, clientDataJSON, attestationObject', en: 'id, clientDataJSON, attestationObject' },
    },
    title: { ja: 'ブラウザがサーバへ送信', en: 'Browser sends it to the server' },
    body: {
      ja: 'ブラウザは credential ID、clientDataJSON、attestationObject をサーバへ送ります。秘密鍵は含まれません。',
      en: 'The browser posts the credential ID, clientDataJSON and attestationObject to the server. The private key is not included.',
    },
  },
  {
    msg: {
      from: 'rp',
      to: 'rp',
      self: true,
      label: { ja: '登録レスポンスを検証', en: 'Verify registration response' },
      detail: { ja: '公開鍵を保存', en: 'store the public key' },
    },
    title: { ja: 'サーバの検証', en: 'Server-side verification' },
    body: {
      ja: 'サーバは (1) clientDataJSON の type が webauthn.create (2) challenge が発行済みで未使用 (3) origin が自サイト (4) rpIdHash が SHA-256(自分の RP ID) (5) UP (必要なら UV) フラグ、を確認し、公開鍵と credentialId を保存します。サーバに残るのは公開鍵だけなので、漏えいしてもログインには使えません。',
      en: 'The server checks (1) clientDataJSON.type is webauthn.create, (2) the challenge was issued and unused, (3) the origin is its own, (4) rpIdHash equals SHA-256 of its RP ID, (5) the UP (and UV if required) flag. It then stores the public key and credentialId. Only public keys live on the server, so a database leak does not let anyone log in.',
    },
  },
  {
    msg: {
      from: 'rp',
      to: 'browser',
      dashed: true,
      label: { ja: '登録完了', en: 'Registration complete' },
    },
    title: { ja: '登録完了', en: 'Done' },
    body: {
      ja: 'パスキーが使えるようになりました。次回からはパスワードを入力せずにログインできます。',
      en: 'The passkey is ready. Next time you can sign in without typing a password.',
    },
  },
]

const authenticate: FlowStep[] = [
  {
    msg: {
      phase: { ja: 'チャレンジの発行', en: 'Challenge issuance' },
      from: 'browser',
      to: 'rp',
      label: { ja: 'ログイン開始', en: 'Start sign-in' },
      detail: { ja: 'ユーザー名 (省略可)', en: 'username (optional)' },
    },
    title: { ja: 'ログインを始める', en: 'Start sign-in' },
    body: {
      ja: 'ユーザー名を入れる方式でも、discoverable credential (resident key) を使ってユーザー名なしで始める方式でも構いません。',
      en: 'It works with a username up front, or with a discoverable credential (resident key) and no username at all.',
    },
  },
  {
    msg: {
      from: 'rp',
      to: 'browser',
      dashed: true,
      label: { ja: 'RequestOptions', en: 'RequestOptions' },
      detail: { ja: 'challenge, rpId, allowCredentials', en: 'challenge, rpId, allowCredentials' },
    },
    title: { ja: 'サーバがチャレンジを発行', en: 'Server issues a challenge' },
    body: {
      ja: '新しい使い捨てチャレンジを作って返します。allowCredentials を空にすると、認証器が保持するパスキーをユーザーに選ばせます。',
      en: 'The server returns a fresh single-use challenge. With an empty allowCredentials the authenticator lets the user pick from its stored passkeys.',
    },
    fields: [
      { name: 'challenge', desc: { ja: '毎回新しい乱数', en: 'A new random value every time' } },
      { name: 'rpId', desc: { ja: '省略時は現在のオリジンの有効ドメイン', en: 'Defaults to the effective domain of the current origin' } },
      { name: 'allowCredentials', desc: { ja: '使ってよい credentialId の一覧 (空なら discoverable)', en: 'Allowed credential IDs (empty means discoverable)' } },
      { name: 'userVerification', desc: { ja: 'required / preferred / discouraged', en: 'required / preferred / discouraged' } },
    ],
  },
  {
    msg: {
      from: 'browser',
      to: 'browser',
      self: true,
      label: { ja: 'clientDataJSON を組み立て', en: 'Build clientDataJSON' },
    },
    title: { ja: 'ブラウザが clientDataJSON を作る', en: 'Browser builds clientDataJSON' },
    body: {
      ja: 'navigator.credentials.get() で、type は "webauthn.get"。origin はブラウザが決めます。偽サイトから呼ぶと origin が偽サイトのものになり、rpId も一致しないので正規サイト用の鍵は使われません。',
      en: 'With navigator.credentials.get() the type is "webauthn.get". The browser decides the origin. Called from a fake site, the origin is the fake site\'s and the rpId does not match, so the real site\'s key is never used.',
    },
    fields: [
      { name: 'type', desc: { ja: '"webauthn.get"', en: '"webauthn.get"' } },
      { name: 'challenge', desc: { ja: '手順 2 のチャレンジ', en: 'The challenge from step 2' } },
      { name: 'origin', desc: { ja: 'ブラウザが付与する呼び出し元オリジン', en: 'The calling origin, set by the browser' } },
    ],
  },
  {
    msg: {
      from: 'browser',
      to: 'auth',
      label: { ja: 'authenticatorGetAssertion', en: 'authenticatorGetAssertion' },
      detail: { ja: 'rpId, SHA-256(clientDataJSON)', en: 'rpId, SHA-256(clientDataJSON)' },
    },
    title: { ja: '認証器に署名を依頼', en: 'Ask the authenticator to sign' },
    body: {
      ja: '認証器は rpId に紐づく資格情報だけを探します。別ドメインの RP ID が来ても、そのドメイン用の鍵は存在しないため応答できません。',
      en: 'The authenticator only looks for credentials bound to that rpId. A different domain\'s RP ID simply has no matching key.',
    },
  },
  {
    msg: {
      from: 'auth',
      to: 'user',
      dashed: true,
      label: { ja: 'ユーザー検証を要求', en: 'Request user verification' },
      detail: { ja: '生体認証 / PIN', en: 'biometric / PIN' },
    },
    title: { ja: 'ユーザー検証 (UV)', en: 'User verification (UV)' },
    body: {
      ja: '認証器が生体認証や PIN を要求します。UP / UV フラグは署名される authenticatorData に入るため、サーバは検証の有無を信頼できます。',
      en: 'The authenticator asks for biometrics or a PIN. The UP / UV flags are inside the signed authenticatorData, so the server can trust whether verification happened.',
    },
  },
  {
    msg: {
      from: 'user',
      to: 'auth',
      label: { ja: '指紋 / 顔 / PIN', en: 'Fingerprint / face / PIN' },
    },
    title: { ja: 'ユーザーが承認', en: 'User approves' },
    body: {
      ja: '本人確認は認証器の内側で完結します。',
      en: 'Verification completes entirely inside the authenticator.',
    },
  },
  {
    msg: {
      from: 'auth',
      to: 'auth',
      self: true,
      label: { ja: '秘密鍵で署名', en: 'Sign with the private key' },
      detail: { ja: 'sig = Sign(authData || SHA-256(clientDataJSON))', en: 'sig = Sign(authData || SHA-256(clientDataJSON))' },
    },
    title: { ja: '秘密鍵で署名', en: 'Sign with the private key' },
    body: {
      ja: '認証器は authenticatorData と clientDataJSON のハッシュを連結したものに署名します。ES256 の署名は ASN.1 DER 形式です。署名カウンタが増える認証器もあります。',
      en: 'The authenticator signs authenticatorData concatenated with the hash of clientDataJSON. ES256 signatures are ASN.1 DER-encoded. Some authenticators increment a signature counter.',
    },
    fields: [
      { name: 'authenticatorData', desc: { ja: 'rpIdHash | flags | signCount (登録時と違い公開鍵は含まない)', en: 'rpIdHash | flags | signCount (no public key, unlike registration)' } },
      { name: 'signature', desc: { ja: '署名。ES256 は DER の (r, s)', en: 'Signature; DER-encoded (r, s) for ES256' } },
      { name: 'userHandle', desc: { ja: '登録時の user.id。discoverable のとき誰かを特定する', en: 'The user.id from registration; identifies the user for discoverable credentials' } },
    ],
  },
  {
    msg: {
      from: 'auth',
      to: 'browser',
      dashed: true,
      label: { ja: 'assertion', en: 'assertion' },
      detail: { ja: 'authenticatorData, signature, userHandle', en: 'authenticatorData, signature, userHandle' },
    },
    title: { ja: '認証器が assertion を返す', en: 'Authenticator returns the assertion' },
    body: {
      ja: 'authenticatorData と署名がブラウザに返ります。',
      en: 'authenticatorData and the signature go back to the browser.',
    },
  },
  {
    msg: {
      from: 'browser',
      to: 'rp',
      label: { ja: 'PublicKeyCredential', en: 'PublicKeyCredential' },
      detail: { ja: 'id, clientDataJSON, authenticatorData, signature', en: 'id, clientDataJSON, authenticatorData, signature' },
    },
    title: { ja: 'ブラウザがサーバへ送信', en: 'Browser sends it to the server' },
    body: {
      ja: '送られるのは署名であり、再利用できる秘密ではありません。盗聴されても、チャレンジが使い捨てなので再送できません。',
      en: 'What travels is a signature, not a reusable secret. If it is intercepted it cannot be replayed because the challenge is single-use.',
    },
  },
  {
    msg: {
      from: 'rp',
      to: 'rp',
      self: true,
      label: { ja: '署名を検証', en: 'Verify the assertion' },
      detail: { ja: '保存済み公開鍵で検証', en: 'with the stored public key' },
    },
    title: { ja: 'サーバの検証', en: 'Server-side verification' },
    body: {
      ja: 'credentialId から公開鍵を引き、(1) type = webauthn.get (2) challenge (3) origin (4) rpIdHash (5) UP/UV フラグ (6) 署名 = Verify(pubKey, authData || SHA-256(clientDataJSON)) (7) signCount の増加 (両方 0 は除く)、を確認します。',
      en: 'The server looks up the public key by credentialId and checks (1) type = webauthn.get, (2) challenge, (3) origin, (4) rpIdHash, (5) UP/UV flags, (6) signature = Verify(pubKey, authData || SHA-256(clientDataJSON)), (7) signCount increased (unless both are 0).',
    },
  },
  {
    msg: {
      from: 'rp',
      to: 'browser',
      dashed: true,
      label: { ja: 'ログイン成功', en: 'Signed in' },
      detail: { ja: 'セッション発行', en: 'session issued' },
    },
    title: { ja: 'ログイン成功', en: 'Signed in' },
    body: {
      ja: 'サーバがセッションを発行します。パスワードも OTP も、人が入力する共有秘密は登場しません。',
      en: 'The server issues a session. No password, no OTP: no shared secret typed by a human appears anywhere.',
    },
  },
]

export const FLOWS: Record<FlowMode, FlowStep[]> = { register, authenticate }
