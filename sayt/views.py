from django.contrib import messages
from django.contrib.auth import login, logout, update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import AuthenticationForm
from django.core.paginator import Paginator
from django.db.models import Q
from django.shortcuts import render, redirect, get_object_or_404
from django.urls import reverse

from .forms import PasswordChangeForm, CustomUserRegistrationForm, ContactForm, ChangeProfileForm
from .models import HomePage, AboutPage, Blog, Profile


def get_home():
    return HomePage.objects.filter(is_active=True).first()


def active_blogs():
    return Blog.objects.filter(is_active=True).order_by('-created_at')


def home(request):
    form = ContactForm(request.POST or None)

    if request.method == 'POST':
        if form.is_valid():
            form.save()
            messages.success(request, "Xabaringiz yuborildi! Tez orada javob beraman 🚀")
            return redirect(reverse('home') + '#contact')

    blogs = active_blogs()
    context = {
        'home': get_home(),
        'about': AboutPage.objects.filter(is_active=True).first(),
        'blogs': blogs[:6],
        'blogs_count': blogs.count(),
        'form': form,
    }
    return render(request, 'index.html', context)


def blog_list(request):
    blogs = active_blogs()
    query = request.GET.get('q', '').strip()
    category = request.GET.get('category', '').strip()

    if query:
        blogs = blogs.filter(
            Q(title__icontains=query) | Q(body__icontains=query) | Q(category__icontains=query)
        )
    if category:
        blogs = blogs.filter(category__iexact=category)

    categories = (
        Blog.objects.filter(is_active=True)
        .exclude(category='')
        .values_list('category', flat=True)
        .distinct()
        .order_by('category')
    )

    page_obj = Paginator(blogs, 9).get_page(request.GET.get('page'))

    context = {
        'home': get_home(),
        'page_obj': page_obj,
        'blogs': page_obj.object_list,
        'categories': categories,
        'query': query,
        'active_category': category,
    }
    return render(request, 'blog-list.html', context)


def blog(request, pk):
    article = get_object_or_404(Blog, pk=pk, is_active=True)
    others = active_blogs().exclude(pk=article.pk)
    # avval shu turdagi loyihalar, keyin qolganlari — jami 6 tagacha (bir xil turdagi kam bo'lsa ham bo'lim to'la chiqadi)
    same = list(others.filter(category__iexact=article.category)[:6]) if article.category else []
    rest = list(others.exclude(pk__in=[b.pk for b in same])[:6 - len(same)])

    ctx = {
        'home': get_home(),
        'blog': article,
        'related': same + rest,
    }
    return render(request, 'blog-single.html', ctx)


def register(request):
    if request.user.is_authenticated:
        return redirect('home')
    form = CustomUserRegistrationForm(request.POST or None)
    if form.is_valid():
        form.save()
        messages.success(request, "Hisob yaratildi! Endi tizimga kiring.")
        return redirect('login')
    context = {
        'form': form,
        'home': get_home(),
    }
    return render(request, 'register.html', context)


def login_view(request):
    if request.user.is_authenticated:
        return redirect('home')
    form = AuthenticationForm()
    if request.method == 'POST':
        form = AuthenticationForm(request, data=request.POST)
        if form.is_valid():
            user = form.get_user()
            login(request, user)
            next_url = request.GET.get('next')
            if next_url and next_url.startswith('/') and not next_url.startswith('//'):
                return redirect(next_url)
            return redirect('home')
    context = {
        'form': form,
        'home': get_home(),
    }
    return render(request, 'login.html', context)


def logout_view(request):
    if not request.user.is_authenticated:
        return redirect('home')
    if request.method == 'POST':
        logout(request)
        return redirect('home')
    return render(request, 'logout.html', {'home': get_home()})


@login_required
def profile(request):
    profile, created = Profile.objects.get_or_create(user=request.user)
    context = {
        'profile': profile,
        'home': get_home(),
    }
    return render(request, "profile.html", context)


@login_required
def profile_change(request):
    profile, created = Profile.objects.get_or_create(user=request.user)
    if request.method == "POST":
        form = ChangeProfileForm(request.POST, request.FILES, instance=profile)
        if form.is_valid():
            form.save()
            user = request.user
            username = form.cleaned_data.get('username')
            email = form.cleaned_data.get('email')
            full_name = form.cleaned_data.get('full_name')
            if username:
                user.username = username
            if email:
                user.email = email
            if full_name:
                parts = full_name.split(' ', 1)
                user.first_name = parts[0]
                user.last_name = parts[1] if len(parts) > 1 else ''
            user.save()
            messages.success(request, "Profil yangilandi ✅")
            return redirect("profile")
    else:
        form = ChangeProfileForm(instance=profile)

    context = {
        'form': form,
        'home': get_home(),
        'profile': profile,
    }
    return render(request, "profile-change.html", context)


@login_required
def change_password(request):
    if request.method == 'POST':
        form = PasswordChangeForm(user=request.user, data=request.POST)
        if form.is_valid():
            user = form.save()
            update_session_auth_hash(request, user)
            messages.success(request, "Parol yangilandi 🔐")
            return redirect('profile')
    else:
        form = PasswordChangeForm(user=request.user)
    context = {
        'form': form,
        'home': get_home(),
    }
    return render(request, 'change-password.html', context)
