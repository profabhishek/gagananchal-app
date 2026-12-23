<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CommentReport extends Model
{
    protected $fillable = ['issue_comment_id', 'app_user_id', 'reason'];
}
