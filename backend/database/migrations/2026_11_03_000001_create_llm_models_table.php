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
        Schema::create('llm_models', function (Blueprint $table) {
            $table->id();
            $table->string('name');                      // e.g. "Qwen 2.5 3B"
            $table->string('model_code')->unique();       // e.g. "qwen2.5:3b"
            $table->string('provider')->default('internal_ollama'); // "internal_ollama", "openai", "gemini"
            $table->string('api_endpoint')->nullable();   // specific endpoint if different from default
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('llm_models');
    }
};

