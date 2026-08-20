
```
formmemory
├─ apps
│  ├─ dashboard
│  │  ├─ .eslintrc.json
│  │  ├─ app
│  │  │  ├─ (auth)
│  │  │  │  ├─ layout.tsx
│  │  │  │  ├─ login
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ register
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ reset-password
│  │  │  │  │  └─ page.tsx
│  │  │  │  └─ verify-email
│  │  │  │     └─ page.tsx
│  │  │  ├─ (dashboard)
│  │  │  │  ├─ dashboard
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ devices
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ forms
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ layout.tsx
│  │  │  │  ├─ privacy
│  │  │  │  │  ├─ actions.ts
│  │  │  │  │  ├─ export
│  │  │  │  │  │  └─ route.ts
│  │  │  │  │  ├─ page.tsx
│  │  │  │  │  └─ privacy-client.tsx
│  │  │  │  ├─ profiles
│  │  │  │  │  ├─ actions.ts
│  │  │  │  │  ├─ page.tsx
│  │  │  │  │  └─ [id]
│  │  │  │  │     ├─ actions.ts
│  │  │  │  │     └─ page.tsx
│  │  │  │  ├─ security
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ settings
│  │  │  │  │  └─ page.tsx
│  │  │  │  └─ websites
│  │  │  │     ├─ actions.ts
│  │  │  │     └─ page.tsx
│  │  │  ├─ auth
│  │  │  │  └─ callback
│  │  │  │     └─ route.ts
│  │  │  ├─ globals.css
│  │  │  ├─ layout.tsx
│  │  │  └─ page.tsx
│  │  ├─ components
│  │  │  ├─ auth
│  │  │  │  ├─ LoginForm.tsx
│  │  │  │  ├─ RegisterForm.tsx
│  │  │  │  └─ ResetPasswordForm.tsx
│  │  │  ├─ dashboard
│  │  │  │  ├─ Sidebar.tsx
│  │  │  │  └─ UserMenu.tsx
│  │  │  ├─ profiles
│  │  │  │  ├─ AddFieldButton.tsx
│  │  │  │  ├─ AddFieldDialog.tsx
│  │  │  │  ├─ CreateProfileDialog.tsx
│  │  │  │  ├─ DeleteProfileButton.tsx
│  │  │  │  ├─ EditFieldForm.tsx
│  │  │  │  ├─ EditProfileNameForm.tsx
│  │  │  │  ├─ ProfileCard.tsx
│  │  │  │  ├─ ProfileFieldRow.tsx
│  │  │  │  └─ ProfileFieldsSection.tsx
│  │  │  ├─ ui
│  │  │  │  └─ FylloLogo.tsx
│  │  │  └─ websites
│  │  │     ├─ AddDomainDialog.tsx
│  │  │     ├─ DomainRow.tsx
│  │  │     └─ PermissionBadge.tsx
│  │  ├─ lib
│  │  │  ├─ field-categories.ts
│  │  │  ├─ supabase
│  │  │  │  ├─ client.ts
│  │  │  │  ├─ middleware.ts
│  │  │  │  └─ server.ts
│  │  │  └─ utils.ts
│  │  ├─ middleware.ts
│  │  ├─ next-env.d.ts
│  │  ├─ next.config.js
│  │  ├─ package.json
│  │  ├─ postcss.config.js
│  │  ├─ public
│  │  │  └─ logo.png
│  │  ├─ tailwind.config.ts
│  │  ├─ tsconfig.json
│  │  └─ tsconfig.node.json
│  └─ extension
│     ├─ index.html
│     ├─ manifest.json
│     ├─ package.json
│     ├─ public
│     │  ├─ apple-touch-icon.png
│     │  ├─ favicon.ico
│     │  ├─ icons
│     │  │  ├─ icon128.png
│     │  │  ├─ icon16.png
│     │  │  ├─ icon32.png
│     │  │  └─ icon48.png
│     │  └─ logo.png
│     ├─ scripts
│     │  └─ generate-icons.mjs
│     ├─ src
│     │  ├─ autofill
│     │  │  ├─ AutofillEngine.ts
│     │  │  ├─ DomFiller.ts
│     │  │  ├─ FillHighlighter.ts
│     │  │  ├─ OptionExtractor.ts
│     │  │  └─ OptionMatcher.ts
│     │  ├─ background
│     │  │  ├─ AuthManager.ts
│     │  │  └─ index.ts
│     │  ├─ confidence
│     │  │  ├─ ConfidenceConfig.ts
│     │  │  ├─ ConfidenceEngine.ts
│     │  │  └─ ExplanationBuilder.ts
│     │  ├─ content
│     │  │  └─ index.ts
│     │  ├─ debug
│     │  │  ├─ DebugOverlay.ts
│     │  │  └─ DebugOverlayStyles.ts
│     │  ├─ detection
│     │  │  ├─ ContextExtractor.ts
│     │  │  ├─ FieldExtractor.ts
│     │  │  ├─ FormDetector.ts
│     │  │  ├─ LabelResolver.ts
│     │  │  ├─ MutationWatcher.ts
│     │  │  ├─ SelectorGenerator.ts
│     │  │  ├─ SensitivityDetector.ts
│     │  │  ├─ ShadowDomWalker.ts
│     │  │  ├─ taxonomy
│     │  │  │  ├─ AutocompleteMap.ts
│     │  │  │  ├─ BuiltinAliases.ts
│     │  │  │  ├─ FieldCategories.ts
│     │  │  │  ├─ index.ts
│     │  │  │  ├─ KnownPatterns.ts
│     │  │  │  └─ SensitiveAutocomplete.ts
│     │  │  └─ VisibilityChecker.ts
│     │  ├─ intelligence
│     │  │  ├─ AiClassificationCache.ts
│     │  │  ├─ ClassificationCombiner.ts
│     │  │  ├─ FieldIntelligenceEngine.ts
│     │  │  └─ levels
│     │  │     ├─ Level1HtmlSemantics.ts
│     │  │     ├─ Level2Autocomplete.ts
│     │  │     ├─ Level3KnownPatterns.ts
│     │  │     ├─ Level4FuzzyNameMatch.ts
│     │  │     ├─ Level5LabelAnalysis.ts
│     │  │     ├─ Level6ContextAnalysis.ts
│     │  │     ├─ Level7LearnedAliases.ts
│     │  │     └─ Level8AiClassifier.ts
│     │  ├─ lab
│     │  │  ├─ index.tsx
│     │  │  ├─ lab.css
│     │  │  ├─ lab.html
│     │  │  └─ LabApp.tsx
│     │  ├─ learning
│     │  │  ├─ AliasManager.ts
│     │  │  ├─ BatchLearningPrompt.ts
│     │  │  ├─ BatchLearningQueue.ts
│     │  │  ├─ BatchTriggerDetector.ts
│     │  │  ├─ FieldWatcher.ts
│     │  │  ├─ LearningEngine.ts
│     │  │  ├─ NoveltyChecker.ts
│     │  │  └─ RejectionMemory.ts
│     │  ├─ matching
│     │  │  ├─ MatchingEngine.ts
│     │  │  └─ ValueSelector.ts
│     │  ├─ popup
│     │  │  ├─ App.tsx
│     │  │  ├─ components
│     │  │  │  └─ FylloLogo.tsx
│     │  │  ├─ index.css
│     │  │  ├─ index.tsx
│     │  │  └─ pages
│     │  │     ├─ AuthPage.tsx
│     │  │     ├─ ProfileEditor.tsx
│     │  │     └─ SettingsPage.tsx
│     │  ├─ recovery
│     │  │  ├─ FormRecoveryManager.ts
│     │  │  ├─ FormSessionRepository.ts
│     │  │  ├─ RecoveryPrompt.ts
│     │  │  ├─ SnapshotRecorder.ts
│     │  │  └─ SnapshotRestorer.ts
│     │  ├─ safety
│     │  │  ├─ BlockedDomains.ts
│     │  │  ├─ FormContext.ts
│     │  │  ├─ SafetyEngine.ts
│     │  │  └─ SafetyPolicies.ts
│     │  ├─ shared
│     │  │  ├─ logger.ts
│     │  │  ├─ messages.ts
│     │  │  └─ supabaseClient.ts
│     │  ├─ storage
│     │  │  ├─ FieldAliasRepository.ts
│     │  │  ├─ FieldCorrectionRepository.ts
│     │  │  ├─ LocalDB.ts
│     │  │  ├─ ProfileFieldRepository.ts
│     │  │  ├─ ProfileRepository.ts
│     │  │  ├─ StorageManager.ts
│     │  │  └─ uuid.ts
│     │  ├─ sync
│     │  │  ├─ CryptoManager.ts
│     │  │  ├─ SyncManager.ts
│     │  │  ├─ SyncQueue.ts
│     │  │  └─ SyncTypes.ts
│     │  └─ vite-env.d.ts
│     ├─ tsconfig.json
│     ├─ tsconfig.node.json
│     └─ vite.config.ts
├─ package.json
├─ packages
│  ├─ config
│  │  ├─ eslint.js
│  │  ├─ package.json
│  │  ├─ prettier.js
│  │  └─ tsconfig.base.json
│  ├─ shared
│  │  ├─ package.json
│  │  ├─ src
│  │  │  ├─ cryptoUtils.ts
│  │  │  ├─ hashUtils.ts
│  │  │  ├─ index.ts
│  │  │  └─ textUtils.ts
│  │  └─ tsconfig.json
│  ├─ types
│  │  ├─ package.json
│  │  ├─ src
│  │  │  ├─ auth.ts
│  │  │  ├─ common.ts
│  │  │  ├─ fields.ts
│  │  │  ├─ index.ts
│  │  │  ├─ learning.ts
│  │  │  ├─ matching.ts
│  │  │  ├─ profile.ts
│  │  │  ├─ session.ts
│  │  │  └─ sync.ts
│  │  └─ tsconfig.json
│  └─ validation
│     ├─ package.json
│     ├─ src
│     │  ├─ fieldSchema.ts
│     │  ├─ index.ts
│     │  ├─ profileSchema.ts
│     │  └─ syncSchema.ts
│     └─ tsconfig.json
├─ pnpm-lock.yaml
├─ pnpm-workspace.yaml
├─ README.md
├─ supabase
│  ├─ config.toml
│  ├─ functions
│  │  └─ classify-field
│  │     ├─ .npmrc
│  │     ├─ deno.json
│  │     └─ index.ts
│  ├─ migrations
│  │  ├─ 20250115000000_initial_schema.sql
│  │  ├─ 20250115000001_rls_policies.sql
│  │  └─ 20250115000002_auth_triggers.sql
│  └─ README.md
└─ turbo.json

```