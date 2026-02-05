const http = require('http');

async function postData(url = '', data = {}, apiKey = '') {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const options = {
            hostname: urlObj.hostname,
            port: urlObj.port,
            path: urlObj.pathname,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey
            }
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, body: JSON.parse(body) });
                } catch (e) {
                    resolve({ status: res.statusCode, body: body });
                }
            });
        });

        req.on('error', (e) => reject(e));
        req.write(JSON.stringify(data));
        req.end();
    });
}

async function checkHealth() {
    return new Promise((resolve) => {
        http.get('http://localhost:3000/health', (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                console.log('Health Check:', res.statusCode, body);
                resolve();
            });
        }).on('error', (e) => {
            console.error('Health Check Failed:', e.message);
            resolve();
        });
    });
}

async function main() {
    await checkHealth();

    console.log('\nSending Test Message...');
    try {
        const response = await postData('http://localhost:3000/api/message', {
            conversation_id: 'test-node-1',
            message: 'Hello, I have a specific business proposal for you.'
        }, 'default_dev_key');

        console.log('Response Status:', response.status);
        console.log('Response Body:', JSON.stringify(response.body, null, 2));
    } catch (error) {
        console.error('Test Failed:', error);
    }
}

main();
