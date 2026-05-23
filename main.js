// HTMLの要素を取得
const apiKeyInput = document.getElementById('apiKey');
const saveKeyBtn = document.getElementById('saveKeyBtn');
const keyStatus = document.getElementById('keyStatus');
const audioFile = document.getElementById('audioFile');
const submitBtn = document.getElementById('submitBtn');
const loading = document.getElementById('loading');
const errorMessage = document.getElementById('errorMessage');
const resultSection = document.getElementById('resultSection');

// 画面読み込み時に保存されたAPIキーがあれば復元
window.addEventListener('DOMContentLoaded', () => {
    const savedKey = localStorage.getItem('gemini_api_key');
    if (savedKey) {
        apiKeyInput.value = savedKey;
        keyStatus.textContent = "保存済み";
    }
});

// APIキーを保存する処理
saveKeyBtn.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    if (key) {
        localStorage.setItem('gemini_api_key', key);
        keyStatus.textContent = "保存しました！";
        keyStatus.style.color = "#10b981";
    } else {
        keyStatus.textContent = "キーを入力してください";
        keyStatus.style.color = "#ef4444";
    }
});

// 音声ファイルをBase64（文字列）に変換する関数
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            // "data:audio/mp3;base64,XXXXX..." の "XXXXX..." の部分だけを取り出す
            const base64String = reader.result.split(',')[1];
            resolve(base64String);
        };
        reader.onerror = error => reject(error);
    });
}

// 実行ボタンの処理（Gemini API呼び出し）
submitBtn.addEventListener('click', async () => {
    errorMessage.classList.add('hidden');
    resultSection.classList.add('hidden');
    errorMessage.textContent = "";

    const key = localStorage.getItem('gemini_api_key');
    if (!key) {
        showError("APIキーが設定されていません。");
        return;
    }

    if (audioFile.files.length === 0) {
        showError("音声ファイルを選択してください。");
        return;
    }

    loading.classList.remove('hidden');
    submitBtn.disabled = true;

    try {
        const file = audioFile.files[0];
        // 音声ファイルをBase64に変換
        const base64Data = await fileToBase64(file);
        // ファイルの形式を取得（不明な場合は mp3 をデフォルトに）
        const mimeType = file.type || 'audio/mp3';

        // エンドポイントURL（モデルは gemini-1.5-flash を指定）
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`;

        // Geminiへのリクエストデータ（指示文と音声データ）
        const requestBody = {
            contents: [{
                parts: [
                    { text: "この音声の文字起こしをしてください。タイムスタンプや不要な装飾は省いて、全文をテキストのみで出力してください。" },
                    {
                        inline_data: {
                            mime_type: mimeType,
                            data: base64Data
                        }
                    }
                ]
            }]
        };

        // API通信を実行
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
        });

        // エラー時の処理
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error.message || "API通信エラーが発生しました");
        }

        // 成功時の処理
        const data = await response.json();
        const transcriptText = data.candidates[0].content.parts[0].text;

        // 画面に出力
        document.getElementById('transcriptOutput').textContent = transcriptText;

        // （要約はまだ実装していないので仮のテキストを入れる）
        document.getElementById('summaryOutput').textContent = "（要約は次のフェーズで実装します）";

        loading.classList.add('hidden');
        submitBtn.disabled = false;
        resultSection.classList.remove('hidden');

    } catch (error) {
        console.error(error); // 開発者ツール用にログ出し
        showError("処理に失敗しました: " + error.message);
        loading.classList.add('hidden');
        submitBtn.disabled = false;
    }
});

// エラー表示関数
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

// コピー機能
document.getElementById('copyTranscriptBtn').addEventListener('click', () => {
    const text = document.getElementById('transcriptOutput').innerText;
    navigator.clipboard.writeText(text).then(() => alert('文字起こしをコピーしました'));
});
document.getElementById('copySummaryBtn').addEventListener('click', () => {
    const text = document.getElementById('summaryOutput').innerText;
    navigator.clipboard.writeText(text).then(() => alert('要約・要点をコピーしました'));
});