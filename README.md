# 加泰语背单词 Web App

一个面向中文母语者学习加泰语的轻量背单词 PWA，也支持以后添加西班牙语单词。项目使用 Next.js、React、TypeScript，数据保存在浏览器 localStorage，不需要登录、数据库或 OpenAI API。

## 功能

- 今日复习：只显示 `dueDate <= 今天` 的单词
- 单词卡片：默认隐藏答案，点击后显示中文释义、发音提示、例句、翻译和备注
- 系统发音：加泰语 `ca-ES`，西班牙语 `es-ES`
- 加泰语语音诊断：可查看浏览器 voices，优先使用 Montse / `ca-ES` / `ca`
- 三种反馈：认识、模糊、不认识
- 简化 SM-2 / Anki 风格间隔重复
- 全部词库、搜索、收藏重点词、今日待复习筛选
- 添加加泰语 / 西班牙语单词
- 导入 Anki / CSV 背单词计划表
- 学习统计
- PWA：manifest、图标、Service Worker，可添加到手机主屏幕
- 内置 50+ 个加泰语常用词

## 本地运行

```bash
pnpm install
pnpm dev
```

打开：

```text
http://localhost:3000
```

如果你使用 npm：

```bash
npm install
npm run dev
```

## 构建检查

```bash
pnpm typecheck
pnpm build
```

## 加泰语发音设置

进入“设置”页，可以看到“加泰语发音设置”和“语音诊断”。

- App 会读取 `window.speechSynthesis.getVoices()`。
- 自动优先选择 Montse，其次选择 `ca-ES` / `ca` / Catalan / Català 相关 voice。
- 如果你在 macOS 已安装 Montse，通常会自动显示为当前加泰语 voice。
- 也可以手动选择任意 voice，选择会保存到 localStorage。
- 语速可选：慢速 `0.75`、正常 `1.0`、稍快 `1.15`。
- 点击“测试加泰语发音”会朗读：`Bon dia, em dic Eason. Estic aprenent català.`

默认不会用 `es-ES` 朗读加泰语。只有你在设置里手动选择了西班牙语 voice，或勾选 fallback，才会使用非加泰语语音。

## 导入 CSV

进入“词库”页，使用“导入 Anki / CSV 计划表”入口选择 `.csv` 文件。CSV 需要包含这些字段：

```csv
day,date,theme,catalan,zh,es,en,tags
```

字段映射：

- `catalan` -> 单词 / 短语
- `zh` -> 中文释义
- `es` -> 西班牙语对照
- `en` -> 英语对照
- `theme` -> 主题
- `day` -> 学习天数，例如 `D01`
- `date` -> 计划日期
- `tags` -> 标签，支持逗号、分号、竖线、顿号分隔

导入规则：

- 导入词条固定为加泰语 `ca`。
- `pronunciationHint` 默认等于 `catalan`。
- 如果没有例句字段，不会报错。
- CSV 的 `date` 会作为 `planDate`，表示这个词计划首次学习的日期。
- 有 `date` 的导入词会保持 `status = new`，`dueDate = planDate`。
- 没有 `date` 的导入词会保持 `status = new`，`dueDate = null`，不会进入今日复习。
- 重复词按 `catalan + language` 跳过。
- 导入完成后会显示成功、跳过重复、失败数量。

导入后可以在词库里搜索加泰语、中文、西语、英语、主题和标签，也可以按 day、theme、tags、收藏和今日待复习筛选。

## 手机添加到主屏幕

本地开发时，手机通常需要访问同一局域网内的电脑地址。部署到 Vercel 后，用手机打开 HTTPS 链接：

- iPhone Safari：分享按钮 -> 添加到主屏幕
- Android Chrome：菜单 -> 添加到主屏幕 / 安装应用

## 部署到 Vercel

1. 把项目推送到 GitHub。
2. 打开 [Vercel](https://vercel.com) 并导入这个仓库。
3. Framework Preset 选择 `Next.js`。
4. Build Command 保持默认：`next build`。
5. 点击 Deploy。

部署完成后，Vercel 会给你一个 HTTPS 链接。手机打开这个链接即可使用，也可以添加到主屏幕。

## 部署到 Vercel 并在手机长期使用

网站部署到 Vercel 后，即使 Mac 关机，手机也能通过 Vercel 的 HTTPS 链接访问。配置 Supabase 后，学习数据会同步到云端；未配置或临时离线时，localStorage 会作为本地缓存和 fallback。

### 1. 本地检查

```bash
pnpm install
pnpm typecheck
pnpm build
```

### 2. 推送到 GitHub

如果这个文件夹还不是 Git 仓库，可以执行：

```bash
git init
git add .
git commit -m "Initial deploy"
git branch -M main
git remote add origin <你的 GitHub 仓库地址>
git push -u origin main
```

项目已经包含 `.gitignore`，会忽略 `node_modules`、`.next`、`.env`、系统文件和 TypeScript 构建缓存。

### 3. Vercel 部署

1. 打开 [Vercel](https://vercel.com)。
2. 点击 `Add New Project`。
3. 选择 `Import GitHub Repository`，导入刚才的仓库。
4. Framework 选择 `Next.js`。
5. Install Command 使用 `pnpm install`。
6. Build Command 使用 `pnpm build`。
7. Output Directory 保持默认，不要填写。
8. 点击 `Deploy`。

Vercel 会根据 `package.json` 和 `pnpm-lock.yaml` 识别 pnpm 项目。部署成功后，会得到一个 HTTPS 链接。

### 4. 手机长期使用

1. 用手机 Safari / Chrome 打开 Vercel 提供的 HTTPS 链接。
2. iPhone：Safari 分享按钮 -> 添加到主屏幕。
3. Android：Chrome 菜单 -> 添加到主屏幕 / 安装应用。

以后 Mac 不开机也能访问；只要 Vercel 项目在线、手机有网络，就可以打开这个背单词 App。PWA 会缓存基础页面，网络短暂不可用时也尽量能打开已有页面。

## Supabase 免费云同步

项目支持 Supabase Free Plan：

- Supabase Auth：Email Magic Link 登录
- Supabase Postgres：同步词库和复习记录
- localStorage：作为本地缓存和离线 fallback

### 1. 创建 Supabase 项目

1. 打开 [Supabase](https://supabase.com)。
2. 创建一个 Free Plan 项目。
3. 在 SQL Editor 执行 `supabase/schema.sql`。
4. 在 Authentication -> URL Configuration 里加入你的 Vercel 域名。
5. 在 Project Settings -> API 复制：
   - Project URL
   - anon public key

### 2. 本地环境变量

复制 `.env.example` 为 `.env.local`，填入：

```bash
NEXT_PUBLIC_SUPABASE_URL=你的 Supabase Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的 Supabase anon public key
```

### 3. Vercel 环境变量

在 Vercel 项目 Settings -> Environment Variables 添加同样两个变量：

```bash
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
```

重新部署后，未登录时会显示 Email Magic Link 登录页。首次登录会把旧 localStorage 数据上传到 Supabase，并写入本地迁移标记，避免重复导入。

## 数据说明

配置 Supabase 并登录后，学习数据以 Supabase 为主数据源，localStorage 只作为本地缓存和离线 fallback：

- 复习进度
- 收藏重点词
- 自己添加的单词
- 复习记录
- 语音设置
- CSV 导入的词库

登录后启动流程是：Supabase 拉取云端数据 -> 与本地缓存按 `updatedAt` 合并 -> 写回 localStorage。复习、收藏、添加、导入等本地操作会先更新页面，再异步同步到 Supabase。

如果没有配置 Supabase 环境变量，App 会停留在登录配置提示页。语音设置仍保存在 localStorage；词库和复习记录同步到 Supabase。

## 复习算法

每个单词包含：

- `status`：`new` 未学习、`learning` 短期巩固、`review` 长期复习
- `planDate`：CSV 里的计划首次学习日期，可为空
- `firstLearnedAt`：第一次点击认识 / 模糊 / 不认识的日期
- `repetitions`：连续记住次数
- `intervalDays`：当前间隔天数
- `easeFactor`：难度系数，默认 `2.5`
- `dueDate`：下次复习日期
- `lapses`：遗忘次数
- `lastReviewedAt`：上次复习日期

今日复习页面会先显示到期复习词，再显示今日新词：

- 到期复习词：`status` 是 `learning` 或 `review`，并且 `dueDate <= 今天`
- 今日新词：`status = new`，并且 `planDate <= 今天` 或 `dueDate <= 今天`
- 每日新词受设置里的 `dailyNewLimit` 限制，默认 `40`
- 到期复习词不受 `dailyNewLimit` 限制

反馈规则：

- 不认识：进入 `learning`，`repetitions = 0`，`intervalDays = 0`，`dueDate = 今天`，`lapses + 1`
- 模糊：进入或保持 `learning`，`intervalDays = 1`，`dueDate = 明天`
- 认识：第一次 1 天后，第二次 3 天后，第三次 7 天后并进入 `review`
- 长期复习：`intervalDays = round(intervalDays * easeFactor)`，`easeFactor` 最高 `3.0`

旧数据会自动迁移：如果词条已有 `planDate` 但缺少 `status`，会恢复为 `new`，并把 `dueDate` 设置回 `planDate`，避免旧导入的大词库一次性全部进入今日复习。核心算法在 `src/lib/review.ts`，迁移逻辑在 `src/lib/storage.ts`。
