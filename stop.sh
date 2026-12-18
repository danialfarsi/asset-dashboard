#!/bin/bash
# ============================================================
# 🛑 asset-dashboard (V1) - توقف کامل
# ============================================================
# Frontend: 3000 | Backend: 8000
# DB: asset_db | User: asset_user
# ============================================================
cd "$(dirname "$0")"

echo ""
echo "============================================"
echo "🛑 توقف Asset Dashboard (V1)"
echo "============================================"
echo ""

# ============================================
# 1. توقف فرانت‌اند
# ============================================

# الف) از طریق PID file (اگه start.sh ساخته باشه)
if [ -f /tmp/asset-dashboard-frontend.pid ]; then
    PID=$(cat /tmp/asset-dashboard-frontend.pid)
    if ps -p $PID > /dev/null 2>&1; then
        echo "🎨 توقف فرانت‌اند (PID: $PID)..."
        kill $PID 2>/dev/null || true
        sleep 1
        # اگه هنوز زنده بود، با -9 بکش
        if ps -p $PID > /dev/null 2>&1; then
            echo "   ⚠️  پروسس پاسخ نداد، kill -9..."
            kill -9 $PID 2>/dev/null || true
        fi
    fi
    rm -f /tmp/asset-dashboard-frontend.pid
fi

# ب) پاکسازی هر پروسس Next.js روی پورت 3000
#    (چون start.sh فعلی V1 PID نمی‌سازه، این مرحله ضروریه)
echo "🧹 پاکسازی پورت 3000..."
PIDS=$(lsof -ti:3000 2>/dev/null)
if [ -n "$PIDS" ]; then
    echo "   پروسس‌های روی پورت 3000: $PIDS"
    echo "$PIDS" | xargs kill -9 2>/dev/null || true
    sleep 1
    # چک دوباره
    if lsof -ti:3000 > /dev/null 2>&1; then
        echo "   ⚠️  بعضی پروسس‌ها هنوز زنده‌اند"
    else
        echo "   ✅ پورت 3000 آزاد شد"
    fi
else
    echo "   ✅ پورت 3000 از قبل آزاد بود"
fi

# ============================================
# 2. توقف Docker Compose
# ============================================
echo ""
echo "🐳 توقف Docker Compose (backend + db + redis + neo4j)..."

# چک کنیم Docker/Colima بالاست
if ! docker info > /dev/null 2>&1; then
    echo "   ⚠️  Docker/Colima در حال اجرا نیست — نیازی به down نیست"
else
    # V1 از docker-compose (قدیمی) استفاده می‌کنه، ولی docker compose هم کار می‌کنه
    if docker compose version > /dev/null 2>&1; then
        docker compose down
    else
        docker-compose down
    fi

    if [ $? -eq 0 ]; then
        echo "   ✅ Docker Compose متوقف شد"
    else
        echo "   ⚠️  خطا در docker compose down (ممکنه از قبل متوقف بوده)"
    fi
fi

# ============================================
# 3. نمایش نتیجه
# ============================================
echo ""
echo "============================================"
echo "✅ همه سرویس‌های V1 متوقف شدند."
echo "============================================"
echo ""
echo "📊 وضعیت پورت‌ها:"
if lsof -ti:3000 > /dev/null 2>&1; then
    echo "   ⚠️  پورت 3000 هنوز اشغال است"
else
    echo "   ✅ پورت 3000 آزاد"
fi
if lsof -ti:8000 > /dev/null 2>&1; then
    echo "   ⚠️  پورت 8000 هنوز اشغال است"
else
    echo "   ✅ پورت 8000 آزاد"
fi
echo ""
echo "💡 نکات:"
echo "   • داده‌های دیتابیس (asset_db) حفظ شدند (volume باقی است)."
echo "   • برای حذف کامل داده‌ها:  docker compose down -v"
echo "   • برای استارت مجدد:      ./start.sh"
echo ""
