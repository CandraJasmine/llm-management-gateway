<?php

return [
    'internal' => [
        'base_url' => env('INTERNAL_LLM_URL', 'http://10.20.0.87:11435'),
        'api_key'  => env('INTERNAL_LLM_KEY', ''),
        'timeout'  => (int) env('INTERNAL_LLM_TIMEOUT', 60),
    ],

    // Default limitations for new access grants if not specified
    'defaults' => [
        'daily_request_limit' => 50,
        'monthly_token_limit' => 100000,
    ],

    // Fallback response for testing when office network (10.20.0.87) is unreachable
    'mock_offline' => env('LLM_MOCK_OFFLINE', true),
];

