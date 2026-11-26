<?php

namespace Database\Seeders;

use App\Models\LlmModel;
use App\Models\User;
use App\Models\UserLlmAccess;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class LlmSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $qwenModel = LlmModel::updateOrCreate(
            ['model_code' => 'qwen2.5:3b'],
            [
                'name'         => 'Qwen 2.5 3B',
                'model_code'   => 'qwen2.5:3b',
                'provider'     => 'internal_ollama',
                'api_endpoint' => 'http://10.20.0.87:11435/api/chat',
                'description'  => 'Internal office local LLM model running Qwen 2.5 3B',
                'is_active'    => true,
            ]
        );

        // Also add an alternative model example (e.g. Llama 3 8B)
        $llamaModel = LlmModel::updateOrCreate(
            ['model_code' => 'llama3:8b'],
            [
                'name'         => 'Llama 3 8B',
                'model_code'   => 'llama3:8b',
                'provider'     => 'internal_ollama',
                'api_endpoint' => 'http://10.20.0.87:11435/api/chat',
                'description'  => 'Internal office Llama 3 8B model',
                'is_active'    => true,
            ]
        );

        $today = Carbon::today()->toDateString();

        // Grant access to superadmin
        $superAdmin = User::where('email', 'superadmin@test.com')->first();
        if ($superAdmin) {
            UserLlmAccess::updateOrCreate(
                ['user_id' => $superAdmin->id, 'llm_model_id' => $qwenModel->id],
                [
                    'daily_request_limit' => 1000,
                    'daily_requests_used' => 0,
                    'monthly_token_limit' => 1000000,
                    'monthly_tokens_used' => 0,
                    'last_reset_date'     => $today,
                    'is_active'           => true,
                ]
            );
            UserLlmAccess::updateOrCreate(
                ['user_id' => $superAdmin->id, 'llm_model_id' => $llamaModel->id],
                [
                    'daily_request_limit' => 500,
                    'daily_requests_used' => 0,
                    'monthly_token_limit' => 500000,
                    'monthly_tokens_used' => 0,
                    'last_reset_date'     => $today,
                    'is_active'           => true,
                ]
            );
        }

        // Grant access to admin
        $admin = User::where('email', 'admin@test.com')->first();
        if ($admin) {
            UserLlmAccess::updateOrCreate(
                ['user_id' => $admin->id, 'llm_model_id' => $qwenModel->id],
                [
                    'daily_request_limit' => 200,
                    'daily_requests_used' => 0,
                    'monthly_token_limit' => 250000,
                    'monthly_tokens_used' => 0,
                    'last_reset_date'     => $today,
                    'is_active'           => true,
                ]
            );
        }

        // Grant access to normal user
        $user = User::where('email', 'user@test.com')->first();
        if ($user) {
            UserLlmAccess::updateOrCreate(
                ['user_id' => $user->id, 'llm_model_id' => $qwenModel->id],
                [
                    'daily_request_limit' => 30,
                    'daily_requests_used' => 0,
                    'monthly_token_limit' => 50000,
                    'monthly_tokens_used' => 0,
                    'last_reset_date'     => $today,
                    'is_active'           => true,
                ]
            );
        }
    }
}

