# رفع خطای EAS Build

اگر خطای زیر را دیدی:

`Failed to resolve plugin for module "expo-notifications" ... Do you have node modules installed?`

علت اصلی این است که dependencyها در همان پوشه پروژه نصب نشده‌اند، یا از پوشه اشتباه build گرفته‌ای.

## دستورها در Windows PowerShell

```powershell
cd E:\workndroidocusino-pro
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue
npm install
npx expo install --fix
npx expo config --json
```

اگر `npx expo config --json` بدون خطا اجرا شد، بعد بزن:

```powershell
eas build -p android --profile preview
```

برای انتشار:

```powershell
eas build -p android --profile production
```

در این نسخه، `eas.json` هم آپدیت شده و `cli.appVersionSource` روی `local` تنظیم شده است.
