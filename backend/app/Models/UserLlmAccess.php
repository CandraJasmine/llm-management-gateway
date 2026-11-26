<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class UserLlmAccess extends Model
{
    use HasFactory;

    protected $table = 'user_llm_access';

    protected $fillable = [
        'user_id',
        'llm_model_id',
        'daily_request_limit',
        'daily_requests_used',
        'monthly_token_limit',
        'monthly_tokens_used',
        'last_reset_date',
        'last_used_at',
        'is_active',
    ];

    protected $casts = [
        'daily_request_limit' => 'integer',
        'daily_requests_used' => 'integer',
        'monthly_token_limit' => 'integer',
        'monthly_tokens_used' => 'integer',
        'is_active' => 'boolean',
        'last_reset_date' => 'date',
        'last_used_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function llmModel()
    {
        return $this->belongsTo(LlmModel::class);
    }

    /**
     * Checks if a new day has arrived and resets daily counters if so.
     */
    public function checkAndResetDailyUsage(): void
    {
        $today = Carbon::today()->toDateString();
        $lastReset = $this->last_reset_date ? $this->last_reset_date->toDateString() : null;

        if ($lastReset !== $today) {
            $this->daily_requests_used = 0;
            $this->last_reset_date = $today;
            $this->save();
        }
    }

    /**
     * Returns true if user has remaining requests for today.
     */
    public function canMakeRequest(): bool
    {
        $this->checkAndResetDailyUsage();
        return $this->is_active && ($this->daily_requests_used < $this->daily_request_limit);
    }

    /**
     * Returns true if user has remaining tokens this month.
     */
    public function hasTokenQuota(int $additionalTokens = 0): bool
    {
        return $this->is_active && (($this->monthly_tokens_used + $additionalTokens) <= $this->monthly_token_limit);
    }

    /**
     * Increment usage counters after a successful request.
     */
    public function recordUsage(int $tokens): void
    {
        $this->checkAndResetDailyUsage();
        $this->increment('daily_requests_used');
        $this->increment('monthly_tokens_used', $tokens);
        $this->update(['last_used_at' => Carbon::now()]);
    }
}

