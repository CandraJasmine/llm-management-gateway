<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('user_llm_access', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('llm_model_id')->constrained('llm_models')->onDelete('cascade');
            
            // Limitation controls
            $table->unsignedInteger('daily_request_limit')->default(50);
            $table->unsignedInteger('daily_requests_used')->default(0);
            $table->unsignedBigInteger('monthly_token_limit')->default(100000);
            $table->unsignedBigInteger('monthly_tokens_used')->default(0);
            
            // Auto reset tracking
            $table->date('last_reset_date')->nullable();
            $table->timestamp('last_used_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['user_id', 'llm_model_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_llm_access');
    }
};

