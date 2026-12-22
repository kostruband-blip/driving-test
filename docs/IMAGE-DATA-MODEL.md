# Модель данных изображений

```ts
interface AssetRecord {
  id: string;                       // ua:media:…
  title: string; description: string /* используется как alt */;
  countryId: string; jurisdictionId: string | "neutral";
  categoryIds: string[];            // применимые категории прав
  assetType: "sign" | "marking" | "signal" | "scene" | "block" | "photo";
  format: "svg" | "webp" | "png" | "jpeg";
  filePath: string; contentHash: string;
  sourceId?: string; sourceUrl?: string; sourceAuthor?: string;
  license: string; attributionRequired: boolean; attributionText?: string; shareAlike: boolean;
  creationMethod: "composed" | "drawn_from_spec" | "imported" | "photo" | "ai_illustration";
  templateId?: string; templateVersion?: number;
  generationParameters?: unknown; seed?: number;
  legalReference: { sourceId: string; point: string }[];
  validFrom?: string; validUntil?: string;
  verificationStatus: AssetStatus; test: boolean;
  reviewedBy?: string; reviewedAt?: string; reviewedHash?: string;
  usedBy: string[];                 // вопросы, темы, объяснения, знаки
  createdAt: string; updatedAt: string; contentVersion: number;
}

interface SceneSpec {
  id: string; jurisdictionId: string; templateId: string; templateVersion: number;
  seed: number; params: Record<string, unknown> /* схема своя у каждого шаблона */;
  alt: string; test: boolean;
}

interface PackElement {             // элемент пакета юрисдикции
  code: string; kind: "sign" | "marking" | "signal" | "gesture";
  render: string /* функция блока */; ruleRefs: { sourceId: string; point: string }[];
  validFrom?: string; validUntil?: string; status: AssetStatus;
}
```

Соответствие обязательным полям концепции: `country_id → countryId`, `source_author → sourceAuthor`, `generation_parameters → generationParameters` и т. д. Добавлены `contentHash`, `reviewedHash`, `shareAlike`, `test`, `usedBy`, `templateVersion`.

**Инварианты:** `approved` требует `reviewedHash == contentHash`; `neutral`-элементы не содержат знаков, разметки и сигналов; `imported` требует `sourceUrl`, `license` и сохранённый текст лицензии.
