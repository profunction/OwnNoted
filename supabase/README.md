# 连接账号、云端和付款

没有做这些步骤时，OwnNoted 照常离线使用。先做第 1 到 3 步就能测试登录和同步，付款要等第 5 步。

**不要把数据库密码、secret key、service_role key 或 Google 的 JSON 密钥发给任何人，也不要放进这个仓库。** 只有 Project URL 和 publishable（anon）key 可以公开。

## 1. 开项目
1. 到 https://supabase.com 注册，按 New project。
2. 地区选 **Southeast Asia (Singapore)**，数据库密码自己存好。

## 2. 建资料表
打开 SQL Editor，把 [setup.sql](setup.sql) 全部贴上，按 Run。可以重复运行，不会删资料。

## 3. 连接应用
1. 在 Supabase 的 Connect 或 API Keys 页面复制 **Project URL** 和 **publishable key**。
2. 在应用里打开 ☰ →「账号」，填这两样，按「连接测试」。
3. 用 email 注册。Supabase 自带的寄信每小时只能寄几封，收不到时，测试期间可以在 Authentication → Sign In / Providers → Email 关掉 Confirm email，正式上架前再打开。
4. 应用用 6 位数字确认 email。到 Authentication → Emails，把 Confirm signup 和 Reset password 两个模板里的链接改成 `{{ .Token }}`。
5. 想先试 Plus、不付款：在 SQL Editor 运行 `select give_test_plan('你的email');`，可以用 30 天。

测试好了，把两样填进 `public/cloud-config.js`，用户就不用自己填。

## 4. Google 和 Microsoft 登录
在 Authentication → URL Configuration → Redirect URLs 加：

- `com.profunction.ownnoted://login`（手机）
- `http://127.0.0.1:53682/login`（电脑版）

然后在 Authentication → Sign In / Providers：

| 登录 | 去哪里拿 Client ID 和 secret | 那边要填的回调网址 |
|---|---|---|
| Google | https://console.cloud.google.com → APIs & Services → Credentials → OAuth client → **Web application** | Supabase 的 Google 设置页显示的 Callback URL |
| Microsoft | https://entra.microsoft.com → App registrations，账号类型选「任何组织和个人账号」 | Supabase 的 Azure 设置页显示的 Callback URL |

## 5. Google Play 付款
1. 在 Play Console 设好付款资料，把应用上传到内部测试。
2. 建商品，编号要一模一样：

| 编号 | 种类 | 价钱 |
|---|---|---|
| `plus_monthly` | 订阅，每月自动续 | RM1.50 |
| `plus_lifetime_early` | 一次性商品，前 500 人 | RM14.99 |
| `plus_lifetime` | 一次性商品 | RM29.90 |

3. 在 Google Cloud 开启 Google Play Android Developer API，建一个 service account，下载 JSON 密钥。再到 Play Console → Users and permissions 邀请这个 service account，给它查看财务资料和管理订单的权限。
4. 部署检查付款的程序，并存入密钥（在自己的电脑运行）：

```bash
supabase functions deploy play-purchase --project-ref 你的项目编号
```

```bash
supabase secrets set --project-ref 你的项目编号 GOOGLE_SERVICE_ACCOUNT="$(cat 密钥.json)"
```

5. 在 Play Console → License testing 加自己的 Gmail，测试付款不会扣钱。应用要从 Play 的内部测试安装，直接安装的 APK 不能付款。

## 检查
- `bash supabase/test_setup.sh`：在本机的 PostgreSQL 试资料表和权限。
- `node supabase/test_function.mjs`：用假的 Google 试付款检查。
- `offline/test_cloud.py`：用假的服务器试登录、同步和付款页。
