<!DOCTYPE html>
<html lang="hi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    @php($title = $issue->title_hi ?: $issue->title)
    @php($about = $issue->isSmriti() ? 'स्मृति के संदर्भ से · '.(\App\Models\Issue::SMRITI[$issue->section][0] ?? '') : 'गगनांचल · भारतीय सांस्कृतिक संबंध परिषद')
    <title>{{ $title }} · गगनांचल</title>
    <meta property="og:title" content="{{ $title }}">
    <meta property="og:description" content="{{ $about }}">
    @if ($issue->coverUrl())<meta property="og:image" content="{{ $issue->coverUrl() }}">@endif
    <link rel="stylesheet" href="{{ asset('admin-assets/admin.css') }}?v=3">
</head>
<body>
<header class="topbar"><div class="brand">गगनांचल <small>ICCR</small></div></header>
<main style="max-width:480px;text-align:center">
    <div class="card">
        @if ($issue->coverUrl())<img class="cover-preview" style="width:220px" src="{{ $issue->coverUrl() }}" alt="">@endif
        <h1 class="mt">{{ $title }}</h1>
        @if ($issue->author || $issue->author_hi)<p style="margin:0">{{ $issue->author_hi ?: $issue->author }}</p>@endif
        <p class="sub">{{ $about }}</p>
        <p><a class="btn primary" href="gagananchal://issue/{{ $issue->id }}">ऐप में पढ़ें · Read in the app</a></p>
        <p class="muted">ऐप नहीं है? · Don't have the app?</p>
        <div class="row" style="justify-content:center">
            <a class="btn" href="{{ config('gagananchal.play_store_url') }}">Android</a>
            @if (config('gagananchal.app_store_url'))<a class="btn" href="{{ config('gagananchal.app_store_url') }}">iPhone</a>@endif
        </div>
    </div>
</main>
</body>
</html>
