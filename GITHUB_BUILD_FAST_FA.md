# بیلد سریع APK با GitHub Actions

این روش اکانت Expo/EAS و Android Studio نمی‌خواهد.
GitHub روی سرور خودش APK تستی می‌سازد.

## مراحل

1. در GitHub یک Repository جدید بساز.
2. همه فایل‌های این پوشه را داخل Repository آپلود کن.
3. برو به تب Actions.
4. Workflow با نام Build Android APK را باز کن.
5. روی Run workflow بزن.
6. حدود ۱۰ تا ۲۰ دقیقه صبر کن.
7. بعد از سبز شدن Build، پایین صفحه از بخش Artifacts فایل focusino-debug-apk را دانلود کن.
8. فایل ZIP دانلودشده را Extract کن؛ داخلش فایل app-debug.apk است.
9. APK را به گوشی منتقل کن و نصب کن.

## نکته

این APK برای تست است و ممکن است هنگام نصب هشدار Unknown source بدهد. برای انتشار رسمی در بازار باید بعداً Release APK/AAB با امضای ثابت بسازیم.
