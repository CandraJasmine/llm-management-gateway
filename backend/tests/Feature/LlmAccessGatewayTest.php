<?php

namespace Tests\Feature;

use App\Models\LlmModel;
use App\Models\Role;
use App\Models\User;
use App\Models\UserLlmAccess;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class LlmAccessGatewayTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $user;
    private LlmModel $qwenModel;

    protected function setUp(): void
    {
        parent::setUp();

        // Roles
        $adminRole = Role::create(['slug' => 'admin', 'name' => 'Admin', 'is_default' => false]);
        $userRole = Role::create(['slug' => 'user', 'name' => 'User', 'is_default' => true]);

        // Users
        $this->admin = User::create([
            'name'     => 'Admin User',
            'email'    => 'admin@test.com',
            'password' => Hash::make('secret'),
        ]);
        $this->admin->roles()->attach($adminRole);

        $this->user = User::create([
            'name'     => 'Regular User',
            'email'    => 'user@test.com',
            'password' => Hash::make('secret'),
        ]);
        $this->user->roles()->attach($userRole);

        // Models
        $this->qwenModel = LlmModel::create([
            'name'         => 'Qwen 2.5 3B',
            'model_code'   => 'qwen2.5:3b',
            'provider'     => 'internal_ollama',
            'api_endpoint' => 'http://10.20.0.87:11435/api/chat',
            'description'  => 'Internal office model',
            'is_active'    => true,
        ]);
    }

    public function test_user_can_view_their_llm_access_and_limits(): void
    {
        // Grant user 10 requests / 50000 tokens
        UserLlmAccess::create([
            'user_id'             => $this->user->id,
            'llm_model_id'        => $this->qwenModel->id,
            'daily_request_limit' => 10,
            'daily_requests_used' => 2,
            'monthly_token_limit' => 50000,
            'monthly_tokens_used' => 1200,
            'last_reset_date'     => Carbon::today()->toDateString(),
            'is_active'           => true,
        ]);

        Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/v1/llm/my-access');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.0.model_code', 'qwen2.5:3b')
            ->assertJsonPath('data.0.daily_request_limit', 10)
            ->assertJsonPath('data.0.daily_requests_used', 2)
            ->assertJsonPath('data.0.daily_requests_remaining', 8)
            ->assertJsonPath('data.0.monthly_tokens_remaining', 48800);
    }

    public function test_user_forbidden_when_requesting_unpermitted_model(): void
    {
        Sanctum::actingAs($this->user);

        $response = $this->postJson('/api/v1/llm/chat', [
            'model'    => 'qwen2.5:3b',
            'messages' => [
                ['role' => 'user', 'content' => 'Hello!'],
            ],
        ]);

        $response->assertStatus(403)
            ->assertJsonPath('success', false);
    }

    public function test_user_can_chat_and_usage_is_recorded(): void
    {
        // Mock the internal office Ollama server response
        Http::fake([
            '10.20.0.87:11435/*' => Http::response([
                'model'      => 'qwen2.5:3b',
                'created_at' => Carbon::now()->toIso8601String(),
                'message'    => [
                    'role'    => 'assistant',
                    'content' => 'Halo! Saya asisten AI kantor siap membantu.',
                ],
                'done'              => true,
                'prompt_eval_count' => 15,
                'eval_count'        => 30,
            ], 200),
        ]);

        // Grant access
        $access = UserLlmAccess::create([
            'user_id'             => $this->user->id,
            'llm_model_id'        => $this->qwenModel->id,
            'daily_request_limit' => 50,
            'daily_requests_used' => 0,
            'monthly_token_limit' => 100000,
            'monthly_tokens_used' => 0,
            'last_reset_date'     => Carbon::today()->toDateString(),
            'is_active'           => true,
        ]);

        Sanctum::actingAs($this->user);

        $response = $this->postJson('/api/v1/llm/chat', [
            'model'    => 'qwen2.5:3b',
            'messages' => [
                ['role' => 'user', 'content' => 'Hi'],
            ],
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.message.content', 'Halo! Saya asisten AI kantor siap membantu.')
            ->assertJsonPath('data.usage.total_tokens', 45)
            ->assertJsonPath('data.usage.daily_requests_used', 1)
            ->assertJsonPath('data.usage.daily_requests_remaining', 49);

        // Verify DB was updated
        $access->refresh();
        $this->assertEquals(1, $access->daily_requests_used);
        $this->assertEquals(45, $access->monthly_tokens_used);

        // Verify audit log exists
        $this->assertDatabaseHas('llm_usage_logs', [
            'user_id'      => $this->user->id,
            'llm_model_id' => $this->qwenModel->id,
            'total_tokens' => 45,
            'status'       => 'success',
        ]);
    }

    public function test_user_rate_limited_when_daily_request_limit_exhausted(): void
    {
        // Set used = limit
        UserLlmAccess::create([
            'user_id'             => $this->user->id,
            'llm_model_id'        => $this->qwenModel->id,
            'daily_request_limit' => 5,
            'daily_requests_used' => 5,
            'monthly_token_limit' => 100000,
            'monthly_tokens_used' => 500,
            'last_reset_date'     => Carbon::today()->toDateString(),
            'is_active'           => true,
        ]);

        Sanctum::actingAs($this->user);

        $response = $this->postJson('/api/v1/llm/chat', [
            'model'    => 'qwen2.5:3b',
            'messages' => [
                ['role' => 'user', 'content' => 'Hi'],
            ],
        ]);

        $response->assertStatus(429)
            ->assertJsonPath('success', false);
    }

    public function test_admin_can_assign_model_access_and_limits(): void
    {
        Sanctum::actingAs($this->admin);

        $response = $this->postJson('/api/v1/admin/llm/user-access', [
            'user_id'             => $this->user->id,
            'llm_model_id'        => $this->qwenModel->id,
            'daily_request_limit' => 120,
            'monthly_token_limit' => 200000,
            'is_active'           => true,
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('user_llm_access', [
            'user_id'             => $this->user->id,
            'llm_model_id'        => $this->qwenModel->id,
            'daily_request_limit' => 120,
            'monthly_token_limit' => 200000,
        ]);
    }
}

