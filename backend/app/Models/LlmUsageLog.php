<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class LlmUsageLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'llm_model_id',
        'model_requested',
        'prompt_tokens',
        'completion_tokens',
        'total_tokens',
        'status',
        'response_time_ms',
        'error_message',
    ];

    protected $casts = [
        'prompt_tokens'     => 'integer',
        'completion_tokens' => 'integer',
        'total_tokens'      => 'integer',
        'response_time_ms'  => 'integer',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function llmModel()
    {
        return $this->belongsTo(LlmModel::class);
    }
}

