using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("WAKE / 破浪")]
[assembly: AssemblyProduct("WAKE / 破浪")]
[assembly: AssemblyVersion("1.7.1.0")]

internal sealed class WakeGame : Form {
    [DllImport("user32.dll")] private static extern bool SetProcessDPIAware();
    private readonly WebView2 view = new WebView2();
    private readonly string app = AppDomain.CurrentDomain.BaseDirectory;
    private readonly bool check, night, peaks, storm, bay, cloud;
    private readonly string suite;
    private bool fullScreen = false;
    private Rectangle oldBounds;
    private FormWindowState oldState;
    private readonly Label splash;

    [STAThread] static void Main(string[] args) {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new WakeGame(Array.IndexOf(args, "--verify") >= 0, Array.IndexOf(args, "--night") >= 0, Array.IndexOf(args, "--peaks") >= 0, Array.IndexOf(args, "--storm") >= 0, Array.IndexOf(args, "--bay") >= 0, Array.IndexOf(args, "--cloud") >= 0));
    }

    public WakeGame(bool test, bool nightRace, bool canyon, bool monsoon, bool arena, bool sky) {
        check = test;
        night = nightRace;
        peaks = canyon;
        storm = monsoon;
        bay = arena;
        cloud = sky;
        suite = Path.GetFullPath(Path.Combine(app, "..", "tests"));
        Text = "WAKE / 破浪";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(5,30,50);
        MinimumSize = new Size(880,528);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1366,768);
        WindowState = FormWindowState.Maximized;
        splash = new Label { Text="WAKE   /   破浪", Dock=DockStyle.Fill,
            Font=new Font("Microsoft YaHei",34,FontStyle.Bold|FontStyle.Italic),
            ForeColor=Color.FromArgb(218,255,49), TextAlign=ContentAlignment.MiddleCenter };
        Controls.Add(splash);
        view.DefaultBackgroundColor=BackColor;
        view.Dock=DockStyle.Fill;
        Controls.Add(view);
        Shown += StartGame;
        Activated += delegate { if (view.CoreWebView2 != null) view.Focus(); };
    }

    private void SetFullScreen(bool value) {
        if (value == fullScreen) return;
        fullScreen = value;
        if (value) {
            var monitor = Screen.FromControl(this);
            oldState = WindowState;
            WindowState = FormWindowState.Normal;
            oldBounds = Bounds;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = monitor.Bounds;
        } else {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = oldBounds;
            WindowState = oldState;
        }
        view.Focus();
    }

    private async void StartGame(object sender, EventArgs args) {
        try {
            string game = Path.Combine(app,"WAKE.html");
            if (!File.Exists(game)) throw new FileNotFoundException("请把游戏目录中的 WAKE.html 和程序放在一起。");
            string saves = check ? Path.Combine(suite,"NativeCheck") :
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"WAKE Coral Bay","Profile");
            var env = await CoreWebView2Environment.CreateAsync(null,saves);
            await view.EnsureCoreWebView2Async(env);
            if (IsDisposed) return;
            var core = view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.IsPinchZoomEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = false;
            core.ContainsFullScreenElementChanged += delegate { SetFullScreen(core.ContainsFullScreenElement); };
            core.NewWindowRequested += delegate(object o,CoreWebView2NewWindowRequestedEventArgs e) {e.Handled=true;};
            core.NavigationCompleted += async delegate(object o,CoreWebView2NavigationCompletedEventArgs e) {
                if (IsDisposed) return;
                splash.Hide();
                view.Focus();
                if (check) {
                    try { await Verify(core); }
                    catch (Exception ex) { File.WriteAllText(Path.Combine(suite,"native-error.txt"),ex.ToString()); Environment.ExitCode=1; }
                    Close();
                }
            };
            core.Navigate(new Uri(game).AbsoluteUri+(check?"?test&map=7&storm":cloud?"?map=7":bay?"?map=6":storm?"?map=5&storm":peaks?"?map=4":night?"?map=3":""));
        } catch (Exception ex) {
            if (IsDisposed) return;
            if(check) {
                File.WriteAllText(Path.Combine(suite,"native-error.txt"),ex.ToString()); Environment.ExitCode=1;
            } else {
                MessageBox.Show("无法创建游戏窗口。可以双击同目录的 WAKE.html 进入游戏。\n\n"+ex.Message,Text);
            }
            Close();
        }
    }

    private async Task Verify(CoreWebView2 core) {
        string file=Path.Combine(suite,"native.jsonl");
        File.WriteAllText(file,"");
        for(int i=0;i<80;i++) {
            await Task.Delay(250);
            if (await core.ExecuteScriptAsync("!!(window.wake && wake.frames>5)")=="true")break;
            if(i==79) throw new Exception(await core.ExecuteScriptAsync("document.body.innerText"));
        }
        await Task.Delay(1700);
        File.AppendAllText(file,await core.ExecuteScriptAsync("wake.report()")+"\n");
        using(var s=File.Create(Path.Combine(suite,"native-menu.jpg")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg,s);
        await core.ExecuteScriptAsync("wake.start('storm');wake.drive(true)");
        await Task.Delay(7350);
        using(var s=File.Create(Path.Combine(suite,"native-drive.jpg")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg,s);
        await Task.Delay(3200);
        File.AppendAllText(file,await core.ExecuteScriptAsync("wake.report()")+"\n");
        if(await core.ExecuteScriptAsync("wake.report().mapId===7 && wake.report().boats.length===8 && wake.report().boats[0][0]>=1")!="true")throw new Exception("No progress");
    }
}
