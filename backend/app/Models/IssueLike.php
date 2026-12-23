<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class IssueLike extends Model
{
    protected $fillable = ['issue_id', 'app_user_id'];
}
