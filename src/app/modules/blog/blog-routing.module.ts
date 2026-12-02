import { NgModule, inject } from '@angular/core';
import { ResolveFn, RouterModule, Routes } from '@angular/router';
import { catchError, of } from 'rxjs';
import { ArticleComponent } from './components/article/article.component';
import { FormComponent } from './components/form/form.component';
import { ListComponent } from './components/list/list.component';
import { MarkdownPostsService } from './services/markdown-posts';

export const articleResolver: ResolveFn<unknown> = (route) => {
  const slug = route.paramMap.get('slug');
  if (slug) {
    return inject(MarkdownPostsService)
      .getPostBySlug(slug)
      .pipe(catchError(() => of(null)));
  }
  return of(null);
};

const routes: Routes = [
  { path: '', component: ListComponent, title: 'pedro geovanny | blog' },
  { path: 'crear', component: FormComponent, title: 'pedro geovanny | crear post' },
  { path: 'create', component: FormComponent, title: 'pedro geovanny | create post' },
  { path: 'editar/:id', component: FormComponent, title: 'pedro geovanny | editar post' },
  { path: 'edit/:id', component: FormComponent, title: 'pedro geovanny | edit post' },
  {
    path: ':slug',
    component: ArticleComponent,
    resolve: { article: articleResolver },
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class BlogRoutingModule {}
