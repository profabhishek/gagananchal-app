<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class IssuePage extends Model
{
    protected $fillable = ['issue_id', 'page_no', 'image_path', 'thumb_path', 'width', 'height'];

    protected function casts(): array
    {
        return ['page_no' => 'integer', 'width' => 'integer', 'height' => 'integer'];
    }

    public function issue(): BelongsTo
    {
        return $this->belongsTo(Issue::class);
    }

    public function imageUrl(): string
    {
        return Storage::disk('issues')->url($this->image_path);
    }

    public function thumbUrl(): string
    {
        return Storage::disk('issues')->url($this->thumb_path);
    }
}
