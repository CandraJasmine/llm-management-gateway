@echo off
echo ========================================================
echo MENGUJI REQUEST KE LLM GATEWAY DENGAN BEARER TOKEN...
echo ========================================================
echo.

curl.exe -s -X POST http://127.0.0.1:8000/api/v1/llm/chat ^
  -H "Authorization: Bearer 13|1Y52Db0JYPehzhXuKZqXEK1PjdtadJDojixKCn9zcabd3dab" ^
  -H "Content-Type: application/json" ^
  -d "{\"model\": \"qwen2.5:3b\", \"messages\": [{\"role\": \"user\", \"content\": \"Halo, siapa kamu?\"}]}"

echo.
echo.
echo ========================================================
echo PENGUJIAN SELESAI
echo ========================================================

