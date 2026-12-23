<?php

return [
    'admin_name' => env('QA_ADMIN_NAME', 'QA Tester'),
    'admin_email' => env('QA_ADMIN_EMAIL', 'admin@qa-local.test'),
    'admin_password' => env('QA_ADMIN_PASSWORD'),

    'defaults' => [
        'default_report_header' => 'QA Bug Report',
        'default_report_footer' => 'Confidential — Internal QA Documentation',
        'max_upload_size_mb' => 10,
        'webp_quality' => 88,
        'max_image_dimension' => 1920,
        'bug_code_format' => [
            'initial' => 'A',
            'platform_codes' => [
                'website' => 'WEB',
                'ios' => 'APP',
                'android' => 'APK',
            ],
            'area_codes' => [
                'frontend' => 'FE',
                'backend' => 'BE',
                'database' => 'DB',
                'api_integration' => 'API',
                'infrastructure' => 'INF',
                'unknown' => 'UNK',
            ],
            'digits' => 4,
        ],
    ],
];
