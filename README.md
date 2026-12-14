# Quote Diff

**English** · [简体中文](#简体中文)

Compare two price lists by SKU, even if the rows are in a different order. Find price changes, new products and missing items. Review duplicates against the original row numbers and export the filtered results to Excel.

**[Download the offline app](https://github.com/jx57459-cyber/quote-diff/releases/latest/download/quote-diff.html)** · [Releases](https://github.com/jx57459-cyber/quote-diff/releases) · [Report an issue](https://github.com/jx57459-cyber/quote-diff/issues)

Open one HTML file in Chrome or Edge. No account, Excel installation, server, analytics or AI service is required. Files stay in your browser and are cleared on reload.

![Quote Diff showing sample price changes in English](docs/preview.png)

## Quick start

1. Download `quote-diff.html` and open it in a recent Chrome or Edge browser. Alternatively, choose **Code → Download ZIP**, extract the archive and open the HTML file at the top level.
2. Explore the built-in demo or download two sample workbooks under **Help**. For your own comparison, drop one file on each side. Check the worksheet and use **Map columns** to confirm the header row, SKU and unit price.
3. Click **Compare**. Filter by status or search for a product. Sort by the largest increase or decrease. **Export Excel** saves every page of the filtered results.

## Languages

English · 简体中文 · 繁體中文 · العربية · हिन्दी · Français · Português (Brasil) · Deutsch

Quote Diff uses your first supported browser language and falls back to English. Use the globe menu to switch at any time. Only the language preference is saved, where browser storage is available.

The menus, help, examples, messages and exported reports follow your selection. Arabic uses a right-to-left layout. Imported cell values and worksheet names stay in their original language. The app recognizes common column headings in all eight languages, regardless of the selected interface.

## Why match by SKU?

| Old list | Price | New list | Price |
| --- | ---: | --- | ---: |
| A001 Cup | 10 | A003 Umbrella | 20 |
| A002 Bag | 25 | A001 Cup | 10 |
| A003 Umbrella | 18 | A004 Pencil case | 8 |
| | | A002 Bag | 23 |

The umbrella went up 11.11% and the bag went down 8%. The cup moved but its price stayed the same. The pencil case is new. A missing SKU means there was no match in the new list. Check the source before treating the product as discontinued.

## Input and comparison rules

- Use an unencrypted `.xlsx`, or a UTF-8 or GB18030 `.csv` or `.tsv`. Convert legacy `.xls` files to `.xlsx` first. Limits are 12 MB per file, 24 MiB per decompressed entry, 512 columns and 400,000 cells per sheet.
- SKU and unit price are required. Name, variant, unit and currency are optional. Choose a header from the first 50 nonempty rows. One pair of sheets is compared at a time, including hidden rows. Merged values are not filled down.
- Matching trims surrounding spaces and preserves case. Store long SKUs and leading zeros as text. Simple zero padding such as `00000` is supported. Other display formats may differ from Excel.
- Select **SKU + variant** for multiple variants. Each source row in a duplicate group is flagged for review. The count can exceed the number of unique SKUs.
- Use nonnegative prices with up to nine integer digits and six decimal places. In text, use **`1,234.56` in every language**. Commas are thousands separators only. Comparisons use exact integer arithmetic. Percentage changes are rounded to two decimals and omitted if the old price is zero.
- Check tax treatment, units and currencies first. ¥ and 元 mean CNY, and $ means USD. There is no exchange rate conversion or currency inference from cell styling. Conflicting variants, units and currencies are flagged for review.
- Formulas are never evaluated. Paste formulas as values in a copy first. The exported workbook includes original row numbers for verification and omits source formatting and macros.

## Development

Use Node.js 18 or later. No dependency installation is required.

```sh
node --test
node build.cjs
node build.cjs --check
```

| File | Purpose |
| --- | --- |
| `src/locales/*.json`, `src/i18n.js` | Translations, header aliases and language selection |
| `src/compare.js` | Column matching, CSV parsing, arithmetic and review rules |
| `src/workbook.js` | XLSX import and export with browser APIs |
| `src/page.html`, `src/style.css`, `src/app.js` | Interface, file selection, filtering and export |
| `quote-diff.html` | Generated app. Edit the source files and rebuild it. |

When reporting issues, include your browser version, steps and fictional sample data. Keep private quotes and customer information out of public issues.

[MIT License](LICENSE)

---

## 简体中文

[English](#quote-diff) · **简体中文**

把供应商上月和本月的价目表拖进浏览器，按货号找出涨价、降价、新增和缺失的商品。行序可以不同，重复货号会保留原始行号，留给你确认。

**[下载单文件版](https://github.com/jx57459-cyber/quote-diff/releases/latest/download/quote-diff.html)**　·　[查看版本](https://github.com/jx57459-cyber/quote-diff/releases)　·　[反馈问题](https://github.com/jx57459-cyber/quote-diff/issues)

无需注册、联网或安装 Excel。没有模型、API、埋点或后台服务。文件在当前浏览器内处理，刷新即清空。

![Quote Diff 的示例数据和比对结果](docs/preview-zh-CN.png)

### 三步试用

1. 用新版 Chrome 或 Edge 打开下载的 `quote-diff.html`。也可以在仓库点 **Code → Download ZIP**，解压后双击根目录的同名文件。
2. 先查看内置示例，或分别拖入两期报价。点击「调整列对应关系」，检查两侧的货号、单价和表头行。多工作表可单独选择。
3. 点击「开始对比」。按状态、搜索词或涨跌幅查看记录，再用「导出 Excel」保存筛选后的所有页。使用说明里有两份可下载的示例报价表。

### 界面语言

英语 · 简体中文 · 繁体中文 · 阿拉伯语 · 印地语 · 法语 · 葡萄牙语（巴西） · 德语

首次打开时，工具按浏览器偏好选择支持的语言，未匹配时显示英文。点击顶部地球图标旁的菜单即可切换。浏览器允许本地存储时，只会记住语言偏好。

菜单、帮助、示例、错误提示和导出报告随界面语言切换。阿拉伯语采用从右到左的布局。导入文件中的原始内容和工作表名称保持不变。无论选择哪种界面语言，都能识别八种语言中的常见表头。

### 为什么按货号对齐

同一份商品目录经常换序。下面的两份报价里，水杯没有调价，即使它从第一行移到了第二行。

| 旧表 | 单价 | 新表 | 单价 |
| --- | ---: | --- | ---: |
| A001 水杯 | 10 | A003 雨伞 | 20 |
| A002 书包 | 25 | A001 水杯 | 10 |
| A003 雨伞 | 18 | A004 文具盒 | 8 |
| | | A002 书包 | 23 |

结果为雨伞涨价 11.11%，书包降价 8%，文具盒新增，水杯持平。缺失只表示这次未能匹配，不能据此判断商品已经下架。

### 文件及匹配规则

- 支持普通未加密的 `.xlsx`、UTF-8 / GB18030 的 `.csv` 和 `.tsv`。旧版 `.xls` 请先另存为 `.xlsx`。每份文件上限 12 MB，每个解压条目上限 24 MiB，每张表最多 512 列、40 万个单元格。建议先用小样本验证。
- 最少需要货号和单价。可选品名、规格、单位、币种。表头可从前 50 个非空行中选择。一次处理一对工作表，包含隐藏行，合并单元格不会自动向下填充。
- 货号只去掉首尾空格，保留大小写。货号建议存为文本，尤其是长编号和前导零。读取简单的纯零数字格式，例如 `00000`，不还原所有 Excel 显示格式。
- 一货多规格请选择「货号 + 规格」。重复匹配项按每个来源行分别列为「待核对」，不会强行两两配对。待核对的数量是行数，可能多于货号数。
- 比较非负十进制单价，整数部分最多 9 位，小数最多 6 位，各语言的文本价格均采用 **`1,234.56`** 格式，逗号只作千分位。内部用整数比较，涨跌幅保留两位小数。原价为零时不计算百分比。
- 请先统一税率、币种和计价口径。¥ 和元按 CNY、$ 按 USD 解释。不会换汇或根据格式推断货币。识别到规格、单位、币种冲突时会提示核对。
- 不执行公式。选用列中的公式请先在工作簿副本内粘贴为值。结果是新生成的核对表，不包含原文档宏和样式，请按行号回查原件。

### 开发

只需要 Node.js 18 或更高版本，无需安装依赖。

```sh
node --test
node build.cjs
node build.cjs --check
```

| 文件 | 用途 |
| --- | --- |
| `src/locales/*.json`、`src/i18n.js` | 翻译、表头别名和语言选择 |
| `src/compare.js` | 表头识别、文本解析、精确比价和冲突判断 |
| `src/workbook.js` | 基于浏览器内置 API 的 XLSX 读写，面向普通报价表 |
| `src/page.html`、`src/style.css`、`src/app.js` | 多语言界面、导入、筛选和导出 |
| `quote-diff.html` | 生成的单文件应用，请修改源码后重新构建 |

反馈问题时请使用虚构的货号和价格，附复现步骤及浏览器版本。请勿在公开 Issue 上传原始报价、客户信息或商业文件。

[MIT 开源协议](LICENSE)
