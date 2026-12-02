# SPEC: Remove Sidebar Dashboard & Focus on Command-Based File Operations

## 1. Goal
- VSMemo の Activity Bar ビュー（サイドバー／ダッシュボード）およびそれに関連する UI・履歴機能（メモ一覧、移動先一覧、ピン留め、ドラッグ＆ドロップ移動等）をすべて廃止する。
- コマンドパレット・エディタ・エクスプローラーコンテキストメニューから実行する「ファイル操作・Markdown 編集コマンド」のみに特化したシンプルな拡張機能構成へ整理する。

## 2. Non-goals / Out-of-scope
- 残存するファイル操作コマンド（`vsmemo.createDateNote`, `vsmemo.moveFilesToPresetFolder`, `vsmemo.quickMoveCurrentFile`, `vsmemo.archiveCurrentNote`, `vsmemo.listMarkdownFilesInDir`, `vsmemo.clearRecentDestinations`, `vsmemo.configureMoveDestinationAutoRevealExclude`）および Markdown 編集コマンドの挙動変更・新機能追加。
- 既存の設定キー（`vsmemo.*`）および日付ノートテンプレート変数（`${yyyy}`, `${MM}`, `${dd}`, `${title}`, `${ext}`）の仕様変更。
- `src/features/_reference-example/`、`eslint.config.mjs`、`verification/` のガードレールルール緩和。

## 3. Acceptance Criteria
- [ ] **Happy Path (Contributions Removal):** `package.json` から `viewsContainers.activitybar` (`vsmemo`)、`views.vsmemo` (`vsmemo.memosView`, `vsmemo.destinationsView`)、`menus["view/title"]`、`menus["view/item/context"]`、およびサイドバー関連コマンド定義がすべて削除されていること。
- [ ] **Happy Path (Command Consolidation):** 以下のサイドバー専用／重複コマンドが `package.json` および `src/extension.ts` から削除されていること:
  - `vsmemo.openNote`
  - `vsmemo.togglePinNote`
  - `vsmemo.togglePin`
  - `vsmemo.findNote`
  - `vsmemo.showActions`
  - `vsmemo.showMemoMore`
  - `vsmemo.createMemo`
  - `vsmemo.moveMemoQuickPick`
  - `vsmemo.moveActiveMemoQuickPick` (`[ASSUMPTION]` `menus["editor/title"]` からの登録も併せて削除する。エディタ上の移動には `vsmemo.quickMoveCurrentFile` を使用する)
  - `vsmemo.moveActiveMemoToDestination`
  - `vsmemo.moveSidebarNotes`
- [ ] **Happy Path (Module & Test Cleanup):** サイドバー UI・履歴専用のソースコードおよびテスト（`src/sidebarProvider.ts`, `src/destinationProvider.ts`, `src/noteHistory.ts`, `src/noteUi.ts`, `src/moveHistoryTracker.ts`, `src/features/sidebar-ui/`, `src/features/sidebar-note-move/`, `src/test/noteHistory.test.ts`, `src/test/noteUi.test.ts`）が削除され、`src/extension.ts` および `src/moveCore.ts` からそれらへの依存が除去されていること。
- [ ] **Happy Path (Command-Based File Operations):** 残存するファイル操作コマンド（`vsmemo.createDateNote`, `vsmemo.moveFilesToPresetFolder`, `vsmemo.quickMoveCurrentFile`, `vsmemo.archiveCurrentNote`, `vsmemo.listMarkdownFilesInDir`, `vsmemo.clearRecentDestinations`, `vsmemo.configureMoveDestinationAutoRevealExclude`）および Markdown 編集コマンドが引き続き正常に登録・実行できること。
- [ ] **Error / Boundary Case:** 削除されたコマンド ID・ビュー ID・モジュールへの参照が `src/`、`package.json`、`verification/feature-map.json` に残存していないこと。また、過去のバージョンで `workspaceState` 等に保存された旧サイドバー履歴データが存在する環境で `activate()` を実行しても例外やエラーが発生しないこと。
- [ ] **Backward Compatibility:** 維持対象のコマンド ID（`vsmemo.createDateNote`, `vsmemo.moveFilesToPresetFolder`, `vsmemo.quickMoveCurrentFile`, `vsmemo.archiveCurrentNote` 等）、設定キー（`vsmemo.*`）、テンプレート変数（`${yyyy}`, `${MM}`, `${dd}`, `${title}`, `${ext}`）の互換性が保たれ、残存機能の既存テストがすべてパスすること。

## 4. Public API / DB Schema
- **Removed VS Code Contributions (`package.json`):**
  - Views Container: `vsmemo`
  - Views: `vsmemo.memosView`, `vsmemo.destinationsView`
  - Menus: `view/title`, `view/item/context`, `editor/title` (`vsmemo.moveActiveMemoQuickPick`), および廃止コマンドの `commandPalette` エントリ
  - Commands: `vsmemo.openNote`, `vsmemo.togglePinNote`, `vsmemo.togglePin`, `vsmemo.findNote`, `vsmemo.showActions`, `vsmemo.showMemoMore`, `vsmemo.createMemo`, `vsmemo.moveMemoQuickPick`, `vsmemo.moveActiveMemoQuickPick`, `vsmemo.moveActiveMemoToDestination`, `vsmemo.moveSidebarNotes`
- **Retained VS Code Contributions (`package.json`):**
  - Commands: `vsmemo.createDateNote`, `vsmemo.createTableAtPosition`, `vsmemo.insertColumn`, `vsmemo.insertRow`, `vsmemo.convertSelectionToTable`, `vsmemo.deleteColumn`, `vsmemo.deleteRow`, `vsmemo.formatTableAtCursor`, `vsmemo.wrapCodeBlock`, `vsmemo.insertTodayDate`, `vsmemo.listMarkdownFilesInDir`, `vsmemo.moveFilesToPresetFolder`, `vsmemo.quickMoveCurrentFile`, `vsmemo.archiveCurrentNote`, `vsmemo.clearRecentDestinations`, `vsmemo.configureMoveDestinationAutoRevealExclude`
  - Configuration: 既存の `vsmemo.*` 設定プロパティすべて
- **Verification Map (`verification/feature-map.json`):**
  - `sidebar-memo-navigation` フィーチャーを削除し、`create-date-note` と `move-files-to-preset-folder` からサイドバー／ビュー関連セレクタ・フローを削除する。

## 5. Constraints
- **Security:** 残存するファイル作成・移動コマンドにおけるパストラバーサル防止、ワークスペース境界チェック、移動前確認の挙動を損なわないこと。
- **Performance:** 起動時の TreeView 生成やサイドバー用ファイル監視・履歴更新処理を排除し、拡張機能アクティベーション時の不要なオーバーヘッドをなくすこと。
- **Architecture:** `AGENTS.md` の境界ルールを遵守し、`pnpm run verify:all` が警告・エラーなしで通過すること。

## 6. Required Tests
- **Unit:** 残存モジュールのユニットテスト（`dateNoteFile.test.ts`, `autoRevealExclude.test.ts`, `markdownListFile.test.ts`, `referenceExample.test.ts`）がすべてパスすること。
- **Integration / E2E:** `src/test/extension.test.ts` を更新し、サイドバー／D&D／ピン留め関連テストを削除した上で、以下を検証すること：
  - `activate()` 実行時に `vscode.window.createTreeView` が呼ばれないこと。
  - 廃止コマンドが登録されず、維持対象のファイル操作・Markdown 編集コマンドが登録・実行できること。
- **Regression:** `pnpm run verify:all`（型チェック、ESLint、esbuild ビルド、`vscode-test` 全テストスイート、`feature-map.json` 整合性検証）がスキップや緩和なしで全件パスすること。
