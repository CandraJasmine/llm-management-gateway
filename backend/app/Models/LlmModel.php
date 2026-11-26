<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class LlmModel extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'model_code',
        'provider',
        'api_endpoint',
        'description',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public function userAccesses()
    {
        return $this->hasMany(UserLlmAccess::class);
    }

    public function users()
    {
        return $this->belongsToMany(User::class, 'user_llm_access')
            ->withPivot([
                'id',
                'daily_request_limit',
                'daily_requests_used',
                'monthly_token_limit',
                'monthly_tokens_used',
                'last_reset_date',
                'last_used_at',
                'is_active',
            ])
            ->withTimestamps();
    }

    public function usageLogs()
    {
        return $this->hasMany(LlmUsageLog::class);
    }
}

