# 推送项目到 GitHub 详细指南

> 当前仓库地址：`https://github.com/luo712799/Softcup.git`

---

## 一、生成 GitHub Token（一次性操作）

GitHub 不允许直接用密码推送，必须用 Token。

### 1. 打开 Token 页面
浏览器访问：https://github.com/settings/tokens

### 2. 生成新 Token
- 点击 `Generate new token` → `Generate new token (classic)`
- Note：填 `智程推送`
- Expiration：选 `No expiration`
- 勾选权限：**☑ repo**（把 repo 下面所有子项都勾上）
- 拉到最下面，点击绿色 `Generate token` 按钮

### 3. 复制 Token
生成后会显示一串 `ghp_xxxxxxxxxxxxxxxxxxxx`，**立即复制保存**（关闭页面后就看不到了）。

> 如果忘记了旧 Token，直接重新生成一个新的就行，旧的会自动失效。



## 二、推送项目

### 4. 如果你的 Windows 用户名是中文（必看！）

> 如果你的 CMD 显示路径类似 `C:\Users\张三>`，说明用户名是中文。
> 中文用户名会导致 Git 报错，必须先执行下面的修复：

复制下面两行，粘贴到 CMD 中回车：
```bash
mkdir C:\git-home
setx HOME C:\git-home
```
然后**关掉当前 CMD 窗口，重新打开一个新的 CMD**。这一步只需要做一次。

### 5. 进入项目目录
打开 CMD（Win+R → 输入 cmd → 回车），输入：
```bash
E:
cd E:\罗政轩学杂\Claude仓库\Softwarecup
```

### 6. 确认远程地址
```bash
git remote -v
```
应显示：
```
origin  https://github.com/luo712799/Softcup.git (fetch)
origin  https://github.com/luo712799/Softcup.git (push)
```

如果不正确，重新设置：
```bash
git remote remove origin
git remote add origin https://github.com/luo712799/Softcup.git
```

### 7. 确保使用 HTTPS 地址（不要用 SSH）

```bash
git remote set-url origin https://github.com/luo712799/Softcup.git
```
> 这步很重要！如果地址是 `git@github.com:...` 开头（SSH格式），国内网络会连不上。

### 8. 推送
```bash
git push -u origin master
```
会弹出 GitHub 登录窗口（或命令行提示输入）：
```
Username: luo712799
Password: 粘贴第一步生成的 Token（不是GitHub登录密码！）
```

推送成功显示：
```
Enumerating objects: xxx, done.
Writing objects: 100% (xxx/xxx), done.
 * [new branch]      master -> master
```

### 7. 如果推送时网络报错
```bash
# 关闭代理
git config --global --unset http.proxy
git config --global --unset https.proxy

# 再试
git push -u origin master
```



## 三、验证

浏览器打开 https://github.com/luo712799/Softcup ，应看到所有代码。



## 四、以后每次推送

修改代码后只需三步：
```bash
cd E:\罗政轩学杂\Claude仓库\Softwarecup
git add -A
git commit -m "描述你改了什么"
git push
```

第一次输入过 Token 后，Windows 会自动记住，以后不用再输入。



## 五、队友拉取

```bash
git clone https://github.com/luo712799/Softcup.git
cd Softcup
```
然后按 `部署说明.md` 部署。

---

## 常见问题

| 现象 | 解决 |
|------|------|
| `fatal: not a git repository` | 没进入项目目录，执行 `cd E:\罗政轩学杂\Claude仓库\Softwarecup` |
| `Connection was reset` | 网络问题，执行第七步关闭代理 |
| `Authentication failed` | Token 填错了，重新生成一个 |
| `Permission denied (publickey)` | 改用 HTTPS 方式，执行 `git remote set-url origin https://...` |
| 中文路径乱码 | 保持终端在项目目录下执行命令即可 |
touch ~/.ssh/config