# Template rules

How to write a KitKeep template: one file, `templates/v1/<id>.json`, that the KitKeep app downloads and turns into an emergency kit. These rules are written for whoever writes a new template, including the model in the template request system. The full contract with the app is in `docs/domain-rules.md`, section 2. If this file and the domain rules disagree, the domain rules win.

You write **only the template file**. The site's build generates the catalog from the template files, and the request system's script updates `templates/requests.json` itself.

## The format

The file is a JSON object with these fields and no others:

- `format`: exactly `"kitkeep-template"`.
- `id`: the template's id, equal to the file name without `.json`.
- `version`: `1` for a new template, written as a whole number (`1`, not `1.0`).
- `name`: the template's name in every language. The app also suggests it as the kit's name.
- `description`: one or two sentences in every language: what the kit is for and what it covers.
- `items`: the list of items, 1 to 100, in the order they are shown within each importance group.

Each item has these fields and no others:

- `id`: the item's id, unique within the template.
- `importance`: `"essential"` or `"optional"`.
- `name`: the item's name in every language.
- `recommendation` (optional): how much to pack, in every language.

`retired` exists on templates and items, but a new template never uses it.

The machine-readable form of this format is `schema/template.schema.json`. The site's checks (`npm run check`) are stricter than the schema; every rule below is checked unless it says otherwise.

## Ids

- Template and item ids are lowercase kebab-case: `^[a-z0-9]+(-[a-z0-9]+)*$`, 1 to 40 characters. Use English words that describe the thing: `power-outage`, `water-bottles`.
- **A new template always gets a new id.** A template id is never reused, even after the template is retired, and never changed. Ids already taken include every file in every `templates/v*/` folder, retired ones too. The request system also gives you a list of taken ids; never use one of them.
- Item ids only need to be unique within the template. The same item id may appear in different templates.

## Languages

- `en`, `ru`, `pl` and `uk` are all required, for every `name`, `description` and `recommendation`. Write each one as a native speaker would, not as a word-for-word translation.
- Don't add other languages.

## Text rules

These apply to every text, in every language:

- **Lengths**, counted in UTF-16 code units (JavaScript `string.length`):

  | Field | Length |
  |---|---|
  | Template name | 1–60 |
  | Description | 1–300 |
  | Item name | 1–80 |
  | Recommendation | 1–200 |

- No whitespace at the start or end, and no two whitespace characters in a row.
- Unicode NFC (precomposed characters).
- No control characters, line breaks or tabs; no invisible or bidirectional formatting characters (such as U+200B, U+200E, U+202E, U+2066, U+FEFF), no soft hyphen, no private-use characters. Plain letters, digits, punctuation and emoji are fine.
- **No `{{`, `}}` or `$t(`:** the app passes texts to its translation library, which reads these as markup.
- **Plain text only:** no HTML and no Markdown. The app shows text exactly as written. (This one is checked in review, not by the checks.)
- `null` isn't allowed anywhere. Leave an optional field out instead.

## Content

- **Scope:** a kit for emergencies and preparedness: what a person or family should have packed and ready for a specific situation, such as a power outage, an evacuation or a winter car trip.
- **What a good kit contains:** the items that situation really needs, and not much more. Each item is a physical thing someone can buy or pack. Prefer generic names over brand names.
- **Essential or optional:** `essential` is what the kit fails without; `optional` makes it more comfortable or covers less likely cases.
- **Recommendations** are display text for the person packing: a quantity, a size or a short hint ("12 tablets, 500 mg each", "1 per person", "At least 4 m"). The app never calculates with them. Leave the field out when there is nothing useful to say.
- **Order:** list items in the order someone would check them, most important first, within each importance group.
- **Safety:** for medicines, use common over-the-counter products and doses from official guidance, and leave prescription medicines to a general item (such as "Your prescribed medications").

## The example

`templates/v1/emergency-medicine-kit-adult.json` is a published template that follows these rules. Use it as the model for structure, tone and level of detail.
