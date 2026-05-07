# گرفتن APK بدون اکانت Expo و بدون Android Studio

این پروژه یک Workflow آماده GitHub Actions دارد که روی سرورهای GitHub فایل APK تستی می‌سازد.

## مراحل

1. یک ریپازیتوری در GitHub بساز.
2. کل پوشه پروژه را داخل ریپازیتوری آپلود کن.
3. وارد تب **Actions** شو.
4. Workflow با نام **Build Android APK** را انتخاب کن.
5. روی **Run workflow** بزن.
6. بعد از اتمام Build، پایین صفحه از بخش **Artifacts** فایل `focusino-debug-apk` را دانلود کن.
7. فایل ZIP آرتیفکت را باز کن؛ داخلش APK قابل نصب روی گوشی است.

## نکته مهم

این خروجی برای تست است و با debug key امضا می‌شود. برای انتشار رسمی در کافه‌بازار بهتر است نسخه release با کلید دائمی ساخته شود. ساده‌ترین راه release هنوز EAS Build با اکانت رایگان Expo است. اگر نخواهی Expo استفاده کنی، باید release signing را با keystore در GitHub Actions تنظیم کنی.
