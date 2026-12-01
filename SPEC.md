# SPEC: サイドバー「メモ」一覧から「移動先」フォルダへの Drag & Drop 移動

## 1. Goal
- VSMemo サイドバーの「メモ」ビュー (`vsmemoSidebarView`) から「移動先」ビュー (`vsmemoDestinationView`) のフォルダ項目へ、単一または複数選択したメモを Drag & Drop して該当フォルダへ移動できるようにする。あわせて、サイドバーの右クリック移動メニュー (`vsmemo.moveSidebarNotes`) は廃止する。

## 2. Non-goals / Out-of-scope
- `vsmemoSidebarView` の WebviewView 化は行わない（既存のネイティブ `TreeView` を維持する）。
- VS Code 標準エクスプローラーからの Drag & Drop、およびエクスプローラーの右クリックメニュー (`explorer/context`: `vsmemo.moveFilesToPresetFolder`) やコマンドパレット経由の移動コマンド（`vsmemo.quickMoveCurrentFile`, `vsmemo.archiveCurrentNote`）の仕様変更は行わない。`[ASSUMPTION]`
- 「メモ」ビュー内での並び替えドロップ（ピン留め／順序変更）や、「移動先」ビューのフォルダのドラッグ操作は対象外とする。
- 「移動先」ビューの `→` インラインアイコン移動は復活させない。
- `moveCore` の既存移動ルール（上書き禁止、未保存ファイル確認、複数ファイル移動確認ダイアログ、最近使った移動先更新、自動インデックス更新）および既存設定キーの変更は行わない。

## 3. Acceptance Criteria
- [ ] **Happy Path（単一・複数ファイルの Drag & Drop 移動）:** Given `vsmemoSidebarView` にメモが表示され、`vsmemoDestinationView` に 1 件以上の移動先フォルダが表示されている状態、when 単一メモ（または Ctrl/Cmd+Click・Shift+Click で複数選択したメモ）を `vsmemoDestinationView` の移動先フォルダ項目へ Drag & Drop する、then 選択中の全メモが `moveCore`（`fixedDestinationKey` 指定）経由でドロップ先フォルダへ移動され、`NoteHistory` とサイドバー一覧が最新パスへ更新される。
- [ ] **グループ見出し混在・重複 URI の安全な除外:** Given 「固定したメモ」「最近のメモ」のグループ見出しを含む複数選択状態でドラッグした場合、when 移動先フォルダへドロップする、then グループ見出し等の非メモ項目は除外され、重複するメモ URI も 1 件に正規化されたうえで移動される。
- [ ] **右クリック移動メニューの廃止:** Given `vsmemoSidebarView` のメモ項目を右クリックした場合、then `vsmemo.moveSidebarNotes`（「移動先フォルダへ移動...」）はコンテキストメニューに表示されない（ピン切り替え等の既存機能は維持）。
- [ ] **Error / Boundary Case（無効なドロップ先・空ペイロード）:** Given 移動先フォルダ項目以外の空白領域、設定エラー時の警告項目（`移動先を確認してください`）、または有効なメモ URI を含まないデータをドロップした場合、when ドロップイベントが発火する、then 移動処理（`moveCore`）は一切実行されず、アクティブエディタのファイルが誤移動されることもない。
- [ ] **Error / Boundary Case（競合・移動失敗・キャンセル）:** Given 移動先に同名ファイルが存在する、元ファイルが削除済み、または複数移動確認ダイアログでキャンセルされた状態、when 移動先フォルダへドロップする、then 既存の `moveCore` のエラー／キャンセル挙動に従い元ファイルが保持され、履歴・サイドバー表示に不整合が生じない。
- [ ] **Backward Compatibility:** `vsmemoSidebarView` のメモクリックによるオープン、ピン留め／解除、ビュータイトル操作（作成・検索・その他）、`vsmemoDestinationView` の自動 Reveal 除外設定表示・実行、および `pnpm run verify:all` がすべてパスする。

## 4. Public API / DB Schema
- **`package.json` 変更:**
  - `contributes.commands`、`menus.commandPalette`、`menus["view/item/context"]` から `vsmemo.moveSidebarNotes` を削除する。
- **TreeView Drag & Drop 契約:**
  - 独自 MIME タイプ `application/vnd.code.tree.vsmemosidebarview` を使用し、ドラッグ元 (`vsmemoSidebarView`) からドロップ先 (`vsmemoDestinationView`) へメモ URI 一覧を JSON 文字列として受け渡す。
  - `vsmemoSidebarView` は `canSelectMany: true` を維持し、ドラッグのみ許可（`dropMimeTypes: []`）。
  - `vsmemoDestinationView` はドロップのみ許可（`dragMimeTypes: []`, `dropMimeTypes: ['application/vnd.code.tree.vsmemosidebarview']`）。
- **DB / 永続化スキーマ:** 変更なし。

## 5. Constraints
- **Security:**
  - ドロップ時の `DataTransfer` ペイロードは JSON パース失敗・非配列・非文字列・非 `file:` スキーム URI を安全に無視し、不正データで例外終了や意図しないパス操作を行わないこと。
- **Architecture:**
  - `AGENTS.md` に従い、Drag & Drop のシリアライズ／デシリアライズおよびターゲット解決の純粋ロジックは `src/features/<feature-id>/internal/` に配置し、`vscode` へ依存させないこと。
  - `verification/feature-map.json` の `move-files-to-preset-folder` を Drag & Drop 仕様に合わせて更新すること。
- **Performance:**
  - ドラッグ開始・ドロップ受付は `verification/feature-map.json` の予算（500ms 以内）を満たすこと。

## 6. Required Tests
- **Unit:**
  - ドラッグ対象解決（単一・複数・グループ見出し混在・重複 URI・空選択）のシリアライズテスト。
  - ドロップペイロードのパースおよびバリデーション（正常 JSON、不正 JSON、空配列、非 `file:` URI、重複 URI の除外）。
- **Integration / E2E:**
  - `handleDrag` で `DataTransfer` にメモ URI 一覧が格納されること（メモ以外の項目のみの場合は書き込まないこと）。
  - `handleDrop` で `DestinationItem` へドロップした際に `moveCore`（`moveExecutor`）が `selectedUri`, `allSelectedUris`, `fixedDestinationKey` 付きで呼ばれること。
  - `target` が `undefined` や `DestinationItem` 以外、または空ペイロードの場合に `moveExecutor` が呼ばれないこと。
- **Regression:**
  - `pnpm run verify:all`（`feature-map-check`, `check-types`, `lint`, `esbuild`, `compile-tests`, `vscode-test` 全テストスイート）がパスすること。
