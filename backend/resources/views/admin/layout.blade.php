<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="robots" content="noindex, nofollow">
    <title>@yield('title', 'Admin') · Gagananchal App</title>
    <link rel="stylesheet" href="{{ asset('admin-assets/admin.css') }}?v=2">
</head>
<body>
<header class="topbar">
    <div class="brand">गगनांचल <small>App Admin</small></div>
    <nav>
        <a href="{{ route('admin.issues.index') }}" @class(['active' => request()->routeIs('admin.issues.*')])>Issues</a>
        <a href="{{ route('admin.import') }}" @class(['active' => request()->routeIs('admin.import')])>Import from website</a>
        <a href="{{ route('admin.readers.index') }}" @class(['active' => request()->routeIs('admin.readers.*')])>Readers</a>
        <a href="{{ route('admin.institutions.index') }}" @class(['active' => request()->routeIs('admin.institutions.*')])>Institutions</a>
    </nav>
    <form method="post" action="{{ route('admin.logout') }}">
        @csrf
        <button type="submit">Log out</button>
    </form>
</header>
<main>
    @if (session('status'))
        <div class="flash">{{ session('status') }}</div>
    @endif
    @if ($errors->any())
        <div class="errors">
            @foreach ($errors->all() as $error)
                <div>{{ $error }}</div>
            @endforeach
        </div>
    @endif
    @yield('content')
</main>
@stack('scripts')
</body>
</html>
