<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
    ];

    public function roles() {
        return $this->belongsToMany(Role::class, 'user_roles');
    }

    public function hasRole($roleSlug) {
        return $this->roles()->where('slug', $roleSlug)->exists();
    }

    public function hasAnyRole(array $roleSlugs) {
        return $this->roles()->whereIn('slug', $roleSlugs)->exists();
    }

    public function getRoleNames() {
        return $this->roles->pluck('slug')->toArray();
    }

    public function llmAccesses() {
        return $this->hasMany(UserLlmAccess::class);
    }

    public function llmModels() {
        return $this->belongsToMany(LlmModel::class, 'user_llm_access')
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

    public function llmUsageLogs() {
        return $this->hasMany(LlmUsageLog::class);
    }

    public function getAccessForModel(string $modelCode): ?UserLlmAccess {
        return $this->llmAccesses()
            ->whereHas('llmModel', function ($query) use ($modelCode) {
                $query->where('model_code', $modelCode)->where('is_active', true);
            })
            ->where('is_active', true)
            ->first();
    }
}
